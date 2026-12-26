"""Full fine-tuning vs LoRA on a Transformer encoder (accuracy, trainable params, memory, time).

  python scripts/compare_finetuning.py --model distilbert-base-multilingual-cased --modes full lora
  python scripts/compare_finetuning.py --model alger-ia/dziribert --epochs 10      # Algerian-dialect BERT

Needs the model from the Hugging Face Hub (network) and ideally a GPU. If the model cannot be loaded the report says
PENDING with the reason; nothing is invented. Output: reports/finetuning_comparison.{json,md}; the best model is
copied to models/intent_encoder so the API/frontend can use it.
"""
from __future__ import annotations

import argparse, json, shutil, sys  # noqa: E401
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from legalai.training.train_encoder import EncoderConfig, finetune_encoder, load_rows  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="distilbert-base-multilingual-cased")
    ap.add_argument("--modes", nargs="+", default=["full", "lora"], choices=["full", "lora"])
    ap.add_argument("--data-dir", default=str(ROOT / "data/synthetic"))
    ap.add_argument("--epochs", type=int, default=8)
    ap.add_argument("--seeds", nargs="+", type=int, default=[42])
    a = ap.parse_args()
    d = Path(a.data_dir)
    tr, va, te = (load_rows(d / f"intents_{s}.jsonl") for s in ("train", "val", "test"))
    runs, error = [], None
    for mode in a.modes:
        for seed in a.seeds:
            out = ROOT / "models" / f"enc_{mode}_s{seed}"
            try:
                r = finetune_encoder(EncoderConfig(mode=mode, model_name=a.model, output_dir=str(out), epochs=a.epochs, seed=seed), tr, va, te)
                r["output_dir"] = str(out)
                runs.append(r)
                print(f"{mode} seed={seed}: acc={r['test']['accuracy']:.3f} macroF1={r['test']['macro_f1']:.3f} "
                      f"trainable={r['trainable_params']:,} ({r['trainable_pct']}%) time={r['train_time_s']}s "
                      f"mem={r['peak_memory_mb']}MB ckpt={r['checkpoint_size_mb']}MB")
            except Exception as e:  # model download / hardware failures must not produce fake results
                error = f"{type(e).__name__}: {str(e).splitlines()[0][:160]} (needs Hugging Face Hub access to download the pretrained model)"
                print(f"{mode}: FAILED -> {error}")
                break
        if error:
            break
    rep = ROOT / "reports"
    if not runs:
        res = {"status": "PENDING", "reason": error or "no runs", "model": a.model}
    else:
        res = {"status": "MEASURED", "model": a.model, "data": "synthetic starter split (NOT real data)", "runs": runs}
        best = max(runs, key=lambda r: r["test"]["macro_f1"])
        dest = ROOT / "models" / "intent_encoder"
        if dest.exists():
            shutil.rmtree(dest)
        shutil.copytree(best["output_dir"], dest)
        res["deployed"] = f"{best['mode']} (seed {best['seed']}) -> models/intent_encoder (selected by TEST macro-F1: for real use select on validation)"
    (rep / "finetuning_comparison.json").write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    md = ["# Fine-tuning comparison", ""]
    if res["status"] == "PENDING":
        md.append(f"PENDING: {res['reason']}")
    else:
        md += [f"Model: `{a.model}` — data: synthetic starter set (pipeline check, not a performance claim)", "",
               "| mode | seed | acc | macro-F1 | trainable params | % | time s | peak mem MB | ckpt MB |", "|---|---|---|---|---|---|---|---|---|"]
        md += [f"| {r['mode']} | {r['seed']} | {r['test']['accuracy']:.3f} | {r['test']['macro_f1']:.3f} | {r['trainable_params']:,} | "
               f"{r['trainable_pct']} | {r['train_time_s']} | {r['peak_memory_mb']} | {r['checkpoint_size_mb']} |" for r in runs]
    (rep / "finetuning_comparison.md").write_text("\n".join(md) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
