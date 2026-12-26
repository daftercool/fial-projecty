"""Hallucination / answering-without-evidence study + threshold sweep. Output: reports/hallucination_study.{json,md}

  python scripts/hallucination_study.py [--benchmark FILE] [--corpus DIR --real] [--dense]
Uses the lexical groundedness proxy; with GEMINI_API_KEY it also runs an LLM judge (faithfulness).
"""
from __future__ import annotations

import argparse, json, sys  # noqa: E401
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src")); sys.path.insert(0, str(ROOT / "scripts"))  # noqa: E702
from ingest_and_eval_rag import build  # noqa: E402
from legalai.config import get_settings  # noqa: E402
from legalai.evaluation.hallucination import outcome_table, threshold_sweep  # noqa: E402
from legalai.evaluation.rag_eval import load_benchmark  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--corpus", default=str(ROOT / "data/synthetic/corpus"))
    ap.add_argument("--benchmark", default=str(ROOT / "data/benchmarks/retrieval_fixture.jsonl"))
    ap.add_argument("--real", action="store_true")
    ap.add_argument("--k", type=int, default=3)
    a = ap.parse_args()
    bench = load_benchmark(Path(a.benchmark))
    pipe = build(Path(a.corpus), not a.real, chunk_max_chars=400)
    judge = None
    if get_settings().gemini_available:
        from legalai.gemini.service import GeminiService
        judge = GeminiService().faithfulness_fn()
    res = {"benchmark_is_synthetic": all(r.get("synthetic") for r in bench),
           "bm25": outcome_table(pipe, bench, method="bm25", k=a.k, judge=judge),
           "threshold_sweep_bm25": threshold_sweep(pipe, bench, method="bm25", k=a.k)}
    (ROOT / "reports" / "hallucination_study.json").write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    o = res["bm25"]
    md = ["# Hallucination / unsupported-answer study (BM25 + extractive)", "",
          "SYNTHETIC fixture, tiny n: demonstrates the method, not a performance claim.", "",
          f"counts: {o['counts']}", f"unsupported-answer rate: {o['unsupported_answer_rate']}", f"over-abstention: {o['over_abstention_rate']}",
          f"groundedness proxy (lexical): {o['mean_groundedness_proxy']}", f"LLM judge: {o['llm_judge_faithfulness'] or o['llm_judge_note']}", "",
          "| threshold | unsupported-answer rate | over-abstention | grounded-correct |", "|---|---|---|---|"]
    md += [f"| {r['threshold']} | {r['unsupported_answer_rate']} | {r['over_abstention_rate']} | {r['grounded_correct_rate']} |" for r in res["threshold_sweep_bm25"]]
    (ROOT / "reports" / "hallucination_study.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md))


if __name__ == "__main__":
    main()
