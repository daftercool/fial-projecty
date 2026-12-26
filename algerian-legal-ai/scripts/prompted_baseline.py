"""Large model used by PROMPTING ONLY (few-shot Gemini) on the intent test split. Needs GEMINI_API_KEY + network.

  python scripts/prompted_baseline.py
Without credentials it writes a PENDING report. Output: reports/prompted_baseline.json
"""
from __future__ import annotations

import json, sys  # noqa: E401
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from legalai.config import get_settings  # noqa: E402
from legalai.data.jsonl import load_jsonl  # noqa: E402
from legalai.evaluation.intent_eval import evaluate_intent_model  # noqa: E402
from legalai.gemini.service import GeminiService  # noqa: E402
from legalai.nlp.prompted import PromptedIntentClassifier  # noqa: E402
from legalai.schemas import Intent, IntentExample  # noqa: E402


def main() -> None:
    out = ROOT / "reports" / "prompted_baseline.json"
    if not get_settings().gemini_available:
        out.write_text(json.dumps({"status": "PENDING", "reason": "GEMINI_API_KEY not set (and network access to the Gemini API required)"}, indent=2))
        print("PENDING: no GEMINI_API_KEY"); return
    d = ROOT / "data/synthetic"
    train = load_jsonl(d / "intents_train.jsonl", IntentExample)
    test = load_jsonl(d / "intents_test.jsonl", IntentExample)
    m = PromptedIntentClassifier(GeminiService(), [i.value for i in Intent], [{"text": r.text, "label": r.label.value} for r in train])
    r = evaluate_intent_model(m, test, "test", reports_dir=ROOT / "reports", tag="prompted")
    res = {"status": "MEASURED", "model": get_settings().gemini_model, "data": "synthetic starter test split", "failed_calls": m.n_failed,
           "accuracy": r["metrics"]["accuracy"], "macro_f1": r["metrics"]["macro_f1"], "by_language": r["by_language"], "latency": r["latency"]}
    out.write_text(json.dumps(res, ensure_ascii=False, indent=2)); print(res["accuracy"], res["macro_f1"])


if __name__ == "__main__":
    main()
