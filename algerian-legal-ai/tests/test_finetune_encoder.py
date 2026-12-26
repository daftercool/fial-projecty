"""Exercises the real fine-tuning code (full + LoRA) on a tiny RANDOM BERT. Verifies mechanics, cost tracking and
save/load round trip; says nothing about accuracy."""
import json
from pathlib import Path

import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("peft")
pytest.importorskip("transformers")

from legalai.training.train_encoder import EncoderConfig, EncoderIntentClassifier, finetune_encoder, load_rows  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def tiny(tmp_path_factory):
    from tokenizers import Tokenizer, models, pre_tokenizers, trainers
    from transformers import BertConfig, BertForSequenceClassification, PreTrainedTokenizerFast
    d = tmp_path_factory.mktemp("tiny")
    rows = [json.loads(l) for l in open(ROOT / "data/synthetic/intents_train.jsonl", encoding="utf-8")]
    tk = Tokenizer(models.BPE(unk_token="<unk>"))
    tk.pre_tokenizer = pre_tokenizers.ByteLevel()
    tk.train_from_iterator([r["text"] for r in rows],
                           trainers.BpeTrainer(vocab_size=600, special_tokens=["<unk>", "<pad>", "<cls>", "<sep>"]))
    tok = PreTrainedTokenizerFast(tokenizer_object=tk, unk_token="<unk>", pad_token="<pad>", cls_token="<cls>", sep_token="<sep>")
    cfg = BertConfig(vocab_size=tok.vocab_size, hidden_size=32, num_hidden_layers=2, num_attention_heads=2,
                     intermediate_size=64, max_position_embeddings=128, num_labels=6, pad_token_id=tok.pad_token_id)
    BertForSequenceClassification(cfg).save_pretrained(d / "base")
    tok.save_pretrained(d / "base")
    return d / "base"


def _data():
    return (load_rows(ROOT / "data/synthetic/intents_train.jsonl"), load_rows(ROOT / "data/synthetic/intents_val.jsonl"),
            load_rows(ROOT / "data/synthetic/intents_test.jsonl"))


@pytest.mark.parametrize("mode", ["full", "lora"])
def test_finetune_modes_report_costs_and_roundtrip(tiny, tmp_path, mode):
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    tr, va, te = _data()
    cfg = EncoderConfig(mode=mode, model_name=str(tiny), output_dir=str(tmp_path / mode), epochs=2, batch_size=16,
                        lora_target_modules=["query", "value"])
    model = AutoModelForSequenceClassification.from_pretrained(str(tiny), num_labels=6)
    r = finetune_encoder(cfg, tr, va, te, model=model, tokenizer=AutoTokenizer.from_pretrained(str(tiny)))
    assert r["status"] == "MEASURED" and r["n_test"] == len(te) and len(r["history"]) == 2
    assert 0 <= r["test"]["accuracy"] <= 1 and r["train_time_s"] > 0 and r["peak_memory_mb"] > 0
    assert r["latency"]["n"] == len(te) and set(r["by_language"]) >= {"ar", "fr"}
    if mode == "lora":
        assert r["trainable_params"] < 0.5 * r["total_params"]      # adapters + head only
    else:
        assert r["trainable_params"] == r["total_params"]
    clf = EncoderIntentClassifier(tmp_path / mode)
    P = clf.predict_proba(["Quelle est la durée ?", "merci"])
    assert P.shape == (2, 6) and abs(P.sum(1) - 1).max() < 1e-4 and len(clf.classes_) == 6
    assert clf.predict(["merci"])[0] in clf.classes_


def test_load_rows_requires_columns(tmp_path):
    p = tmp_path / "x.jsonl"
    p.write_text('{"text":"a"}\n')
    with pytest.raises(ValueError):
        load_rows(p)
