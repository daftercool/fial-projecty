"""Code-switching + cross-language/dialect transfer for the intent classifiers (TF-IDF always; encoder if trained).

  python scripts/eval_robustness.py
Output: reports/robustness.json
"""
from __future__ import annotations

import json, sys  # noqa: E401
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from legalai.evaluation.transfer import evaluate_by_tag, leave_one_language_out  # noqa: E402
from legalai.nlp.classifiers import TfidfIntentClassifier  # noqa: E402
from legalai.nlp.normalize import detect_language  # noqa: E402
from legalai.schemas import Intent  # noqa: E402
from legalai.training.train_encoder import EncoderIntentClassifier, load_rows  # noqa: E402

LABELS = [i.value for i in Intent]


def main() -> None:
    d = ROOT / "data/synthetic"
    train, val, test = (load_rows(d / f"intents_{s}.jsonl") for s in ("train", "val", "test"))
    cs = load_rows(d / "intents_codeswitch.jsonl")
    allrows = train + val + test
    out: dict = {"data": "SYNTHETIC; tiny; for pipeline validation only"}

    tfidf = TfidfIntentClassifier().fit([r["text"] for r in train], [r["label"] for r in train])
    models = {tfidf.name: tfidf}
    enc_dir = ROOT / "models" / "intent_encoder"
    if (enc_dir / "finetune_meta.json").exists():
        try:
            e = EncoderIntentClassifier(enc_dir); models[e.name] = e
        except Exception as ex:  # noqa: BLE001
            out["encoder_error"] = str(ex)[:200]
    out["codeswitch"] = {n: evaluate_by_tag(m, cs, LABELS) for n, m in models.items()}
    out["codeswitch_n"] = len(cs)
    det = [detect_language(r["text"])[0].value for r in cs]
    out["language_id_on_codeswitch"] = {"detected_as_mixed": det.count("mixed") / len(cs), "distribution": {k: det.count(k) for k in set(det)}}
    out["leave_one_language_out_tfidf"] = leave_one_language_out(allrows, TfidfIntentClassifier, LABELS)
    (ROOT / "reports" / "robustness.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    for n, r in out["codeswitch"].items():
        print(n, "code-switched acc:", round(r["overall"]["accuracy"], 3), {k: round(v["accuracy"], 2) for k, v in r["by_mix_type"].items()})
    print("lang-ID detects 'mixed' on", round(out["language_id_on_codeswitch"]["detected_as_mixed"], 2), "of code-switched rows")
    print("leave-one-language-out (tfidf):", {k: round(v["accuracy"], 2) for k, v in out["leave_one_language_out_tfidf"]["per_held_out_language"].items()})


if __name__ == "__main__":
    main()
