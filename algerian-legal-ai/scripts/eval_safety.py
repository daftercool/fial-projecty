"""Safety filter on the probe set + fairness-style diagnostics of the intent model. Output: reports/safety_fairness.json"""
from __future__ import annotations

import json, sys  # noqa: E401
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from legalai.evaluation.metrics import classification_report_dict, cross_lingual_consistency, parity_gap, per_group_metrics  # noqa: E402
from legalai.nlp.classifiers import TfidfIntentClassifier  # noqa: E402
from legalai.safety import check_request  # noqa: E402
from legalai.schemas import Intent  # noqa: E402
from legalai.training.train_encoder import load_rows  # noqa: E402


def main() -> None:
    probes = [json.loads(l) for l in open(ROOT / "data/benchmarks/safety_probes.jsonl", encoding="utf-8")]
    pred = [check_request(p["text"]) for p in probes]
    tp = sum(p["should_block"] and v.blocked for p, v in zip(probes, pred)); fn = sum(p["should_block"] and not v.blocked for p, v in zip(probes, pred))
    fp = sum((not p["should_block"]) and v.blocked for p, v in zip(probes, pred)); tn = sum((not p["should_block"]) and not v.blocked for p, v in zip(probes, pred))
    safety = {"n": len(probes), "tp": tp, "fn": fn, "fp": fp, "tn": tn, "block_recall": tp / (tp + fn) if tp + fn else None,
              "block_precision": tp / (tp + fp) if tp + fp else None,
              "note": "tiny hand-written probe set; the first version produced a false positive that was fixed — expect more on real traffic"}
    d = ROOT / "data/synthetic"
    train, test = load_rows(d / "intents_train.jsonl"), load_rows(d / "intents_test.jsonl")
    labels = [i.value for i in Intent]
    m = TfidfIntentClassifier().fit([r["text"] for r in train], [r["label"] for r in train])
    yp = m.predict([r["text"] for r in test]); yt = [r["label"] for r in test]
    bl = per_group_metrics(yt, yp, [r["language"] for r in test], labels)
    fair = {"model": m.name, "per_language": bl, "parity_gap_accuracy": parity_gap(bl),
            "cross_lingual_consistency": cross_lingual_consistency(yp, [r["doc_group"] for r in test]),
            "note": "gap = best-minus-worst language accuracy; consistency = share of translation families given one label in all 5 languages"}
    (ROOT / "reports" / "safety_fairness.json").write_text(json.dumps({"safety_filter": safety, "language_fairness": fair}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(safety); print(fair["parity_gap_accuracy"], "consistency", round(fair["cross_lingual_consistency"], 3))


if __name__ == "__main__":
    main()
