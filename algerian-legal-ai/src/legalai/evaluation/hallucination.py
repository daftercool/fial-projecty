"""Hallucination / answer-without-evidence study for the RAG pipeline.

Outcome taxonomy per query (needs gold annotations: answerable + gold article):
  grounded_correct       answerable, answered, cited chunk(s) include the gold evidence
  answered_wrong_source  answerable, answered, but cited evidence does NOT include gold
  over_abstained         answerable, abstained
  correct_abstain        unanswerable, abstained
  unsupported_answer     unanswerable, answered   <- the hallucination risk the brief asks about
Plus a threshold sweep (coverage vs unsupported-answer trade-off) and a lexical groundedness proxy.
NOTE: tune the threshold on a DEV split and report on a separate TEST split; here both use whatever you pass in.
"""
from __future__ import annotations

from collections import Counter
from typing import Callable, Optional

from .metrics import groundedness_proxy
from .rag_eval import gold_chunk_ids


def outcome_table(pipe, bench: list[dict], *, method: str = "bm25", k: int = 3,
                  judge: Optional[Callable[[str, str, list[str]], float]] = None) -> dict:
    counts: Counter = Counter()
    per_query, ground, judged = [], [], []
    for row in bench:
        resp = pipe.answer(row["query"], k=k, method=method)
        retrieved = pipe.retrieve(row["query"], k, method)
        cited = {c.chunk_id for c in resp.citations}
        gold = gold_chunk_ids(pipe, row["gold"]) if row["answerable"] else set()
        if row["answerable"]:
            out = "over_abstained" if resp.abstained else ("grounded_correct" if cited & gold else "answered_wrong_source")
        else:
            out = "correct_abstain" if resp.abstained else "unsupported_answer"
        counts[out] += 1
        g = None
        if not resp.abstained:
            g = groundedness_proxy(resp.answer, [r.chunk.text for r in retrieved[:3]])
            ground.append(g)
            if judge:
                judged.append(judge(row["query"], resp.answer, [r.chunk.text for r in retrieved[:3]]))
        per_query.append({"id": row["id"], "language": row["language"], "outcome": out,
                          "confidence": resp.confidence, "groundedness_proxy": None if g is None else round(g, 3)})
    n_un = counts["correct_abstain"] + counts["unsupported_answer"]
    n_ans = counts["grounded_correct"] + counts["answered_wrong_source"] + counts["over_abstained"]
    return {
        "method": method, "k": k, "threshold": pipe.abstain_threshold, "counts": dict(counts), "n": len(bench),
        "unsupported_answer_rate": counts["unsupported_answer"] / n_un if n_un else None,
        "over_abstention_rate": counts["over_abstained"] / n_ans if n_ans else None,
        "grounded_correct_rate": counts["grounded_correct"] / n_ans if n_ans else None,
        "mean_groundedness_proxy": sum(ground) / len(ground) if ground else None,
        "llm_judge_faithfulness": (sum(judged) / len(judged)) if judged else None,
        "llm_judge_note": None if judged else "not computed: no judge supplied (needs GEMINI_API_KEY) — PENDING",
        "per_query": per_query,
    }


def threshold_sweep(pipe, bench: list[dict], thresholds=(0.0, 0.05, 0.1, 0.15, 0.25, 0.35, 0.5), **kw) -> list[dict]:
    orig = pipe.abstain_threshold
    rows = []
    try:
        for t in thresholds:
            pipe.abstain_threshold = t
            r = outcome_table(pipe, bench, **kw)
            rows.append({"threshold": t, "unsupported_answer_rate": r["unsupported_answer_rate"],
                         "over_abstention_rate": r["over_abstention_rate"], "grounded_correct_rate": r["grounded_correct_rate"]})
    finally:
        pipe.abstain_threshold = orig
    return rows
