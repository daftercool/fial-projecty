"""Fine-tune a Transformer ENCODER for text classification: full fine-tuning vs LoRA, with cost tracking.

Generic over labels/data: JSONL rows need `text` and `label` (optional `language`). Reports accuracy / macro-F1,
per-language metrics, trainable parameters, training time, peak memory and single-request latency so strategies can
be compared on the axes the brief asks for (accuracy, memory, time).

  python scripts/compare_finetuning.py --model distilbert-base-multilingual-cased --modes full lora
"""
from __future__ import annotations

import json
import random
import time
from pathlib import Path
from typing import Literal, Optional, Sequence

import numpy as np
from pydantic import BaseModel

from ..evaluation.metrics import classification_report_dict, confusion, latency_summary, per_group_metrics
from ..logging_utils import get_logger
from ..nlp.normalize import normalize_for_model
from ..system_metrics import peak_rss_mb

log = get_logger(__name__)
META_FILE = "finetune_meta.json"


class EncoderConfig(BaseModel):
    mode: Literal["full", "lora"] = "full"
    model_name: str = "distilbert-base-multilingual-cased"
    output_dir: str = "models/intent_encoder"
    epochs: int = 8
    batch_size: int = 16
    learning_rate: float | None = None      # default: 3e-5 (full) / 3e-4 (lora)
    max_length: int = 64
    seed: int = 42
    lora_r: int = 8
    lora_alpha: int = 16
    lora_dropout: float = 0.1
    lora_target_modules: str | list[str] = "all-linear"
    weight_decay: float = 0.01


def load_rows(path: Path) -> list[dict]:
    rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
    for r in rows:
        if "text" not in r or "label" not in r:
            raise ValueError(f"{path}: every row needs 'text' and 'label'")
        r.setdefault("language", "unknown")
    return rows


def _set_seed(seed: int) -> None:
    import torch
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)  # noqa: E702


def _cpu_peak_mb() -> float:
    return peak_rss_mb()


def _encode(tok, texts: Sequence[str], max_length: int, device):
    enc = tok([normalize_for_model(t) for t in texts], truncation=True, max_length=max_length,
              padding=True, return_tensors="pt")
    return {k: v.to(device) for k, v in enc.items()}


def _predict_proba(model, tok, texts, max_length, device, batch_size=32) -> np.ndarray:
    import torch
    model.eval()
    out = []
    with torch.no_grad():
        for i in range(0, len(texts), batch_size):
            logits = model(**_encode(tok, texts[i:i + batch_size], max_length, device)).logits
            out.append(torch.softmax(logits, -1).cpu().numpy())
    return np.vstack(out)


def finetune_encoder(cfg: EncoderConfig, train: list[dict], val: list[dict], test: list[dict], *,
                     model=None, tokenizer=None) -> dict:
    """Train, keep the best-validation epoch, evaluate on test. `model`/`tokenizer` may be injected (tests)."""
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    _set_seed(cfg.seed)
    labels = sorted({r["label"] for r in train})
    l2i = {l: i for i, l in enumerate(labels)}
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    tok = tokenizer or AutoTokenizer.from_pretrained(cfg.model_name)
    if model is None:
        model = AutoModelForSequenceClassification.from_pretrained(
            cfg.model_name, num_labels=len(labels), id2label=dict(enumerate(labels)), label2id=l2i)

    if cfg.mode == "lora":
        from peft import LoraConfig, TaskType, get_peft_model
        model = get_peft_model(model, LoraConfig(
            task_type=TaskType.SEQ_CLS, r=cfg.lora_r, lora_alpha=cfg.lora_alpha, lora_dropout=cfg.lora_dropout,
            target_modules=cfg.lora_target_modules))
    model.to(device)
    n_total = sum(p.numel() for p in model.parameters())
    n_train = sum(p.numel() for p in model.parameters() if p.requires_grad)

    lr = cfg.learning_rate or (3e-4 if cfg.mode == "lora" else 3e-5)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=lr, weight_decay=cfg.weight_decay)
    out_dir = Path(cfg.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    X = [r["text"] for r in train]
    y = torch.tensor([l2i[r["label"]] for r in train])

    if device.type == "cuda":
        torch.cuda.reset_peak_memory_stats()
    t0 = time.perf_counter()
    best_f1, best_epoch, history = -1.0, -1, []
    for ep in range(cfg.epochs):
        model.train()
        perm = torch.randperm(len(X)).tolist()
        total = 0.0
        for i in range(0, len(X), cfg.batch_size):
            idx = perm[i:i + cfg.batch_size]
            enc = _encode(tok, [X[j] for j in idx], cfg.max_length, device)
            loss = model(**enc, labels=y[idx].to(device)).loss
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step(); opt.zero_grad()  # noqa: E702
            total += loss.item() * len(idx)
        vp = _predict_proba(model, tok, [r["text"] for r in val], cfg.max_length, device) if val else None
        vf1 = classification_report_dict([r["label"] for r in val], [labels[i] for i in vp.argmax(1)], labels)["macro_f1"] if val else 0.0
        history.append({"epoch": ep + 1, "train_loss": round(total / len(X), 4), "val_macro_f1": round(vf1, 4)})
        if vf1 > best_f1:
            best_f1, best_epoch = vf1, ep + 1
            model.save_pretrained(out_dir / "model")      # LoRA: adapter only; full: whole model
    train_time = time.perf_counter() - t0
    peak_mb = (torch.cuda.max_memory_allocated() / 1e6 if device.type == "cuda" else _cpu_peak_mb())
    tok.save_pretrained(out_dir / "model")

    # reload best epoch weights for the test evaluation
    if cfg.mode == "lora":
        from peft import set_peft_model_state_dict
        from safetensors.torch import load_file
        f = out_dir / "model" / "adapter_model.safetensors"
        if f.exists():
            set_peft_model_state_dict(model, load_file(str(f)))
    else:
        from safetensors.torch import load_file
        f = out_dir / "model" / "model.safetensors"
        if f.exists():
            model.load_state_dict(load_file(str(f)), strict=False)
    model.to(device)

    texts = [r["text"] for r in test]
    y_true = [r["label"] for r in test]
    lat = []
    probs = []
    for t in texts:
        s = time.perf_counter()
        probs.append(_predict_proba(model, tok, [t], cfg.max_length, device)[0])
        lat.append((time.perf_counter() - s) * 1000)
    y_pred = [labels[i] for i in np.vstack(probs).argmax(1)]
    size_mb = sum(f.stat().st_size for f in (out_dir / "model").glob("*.safetensors")) / 1e6

    result = {
        "status": "MEASURED", "mode": cfg.mode, "model_name": cfg.model_name, "device": device.type,
        "labels": labels, "n_train": len(train), "n_val": len(val), "n_test": len(test),
        "trainable_params": n_train, "total_params": n_total,
        "trainable_pct": round(100 * n_train / n_total, 3), "train_time_s": round(train_time, 2),
        "peak_memory_mb": round(peak_mb, 1), "peak_memory_kind": "gpu_allocated" if device.type == "cuda" else "cpu_process_rss",
        "checkpoint_size_mb": round(size_mb, 2), "best_epoch": best_epoch, "learning_rate": lr, "epochs": cfg.epochs,
        "history": history,
        "test": classification_report_dict(y_true, y_pred, labels),
        "by_language": per_group_metrics(y_true, y_pred, [r["language"] for r in test], labels),
        "confusion": confusion(y_true, y_pred, labels),
        "latency": latency_summary(lat),
        "seed": cfg.seed,
    }
    (out_dir / META_FILE).write_text(json.dumps(
        {"base_model": cfg.model_name, "mode": cfg.mode, "labels": labels, "max_length": cfg.max_length}, indent=2))
    (out_dir / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    return result


class EncoderIntentClassifier:
    """Inference wrapper around a model produced by finetune_encoder (full or LoRA). Matches the IntentModel protocol."""

    def __init__(self, model_dir: str | Path, device: Optional[str] = None):
        import torch
        from transformers import AutoModelForSequenceClassification, AutoTokenizer
        d = Path(model_dir)
        meta = json.loads((d / META_FILE).read_text())
        self.classes_: list[str] = meta["labels"]
        self.max_length = meta["max_length"]
        self.name = f"encoder_{meta['mode']}[{Path(meta['base_model']).name}]"
        self.device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        self.tok = AutoTokenizer.from_pretrained(d / "model")
        if meta["mode"] == "lora":
            from peft import PeftModel
            base = AutoModelForSequenceClassification.from_pretrained(
                meta["base_model"], num_labels=len(self.classes_))
            self.model = PeftModel.from_pretrained(base, d / "model").merge_and_unload()
        else:
            self.model = AutoModelForSequenceClassification.from_pretrained(d / "model")
        self.model.to(self.device).eval()

    def predict_proba(self, texts: Sequence[str]) -> np.ndarray:
        return _predict_proba(self.model, self.tok, list(texts), self.max_length, self.device)

    def predict(self, texts: Sequence[str]) -> list[str]:
        return [self.classes_[i] for i in self.predict_proba(texts).argmax(1)]
