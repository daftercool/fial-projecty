"""Classification, retrieval, citation, abstention metrics + latency/memory tracking."""
from __future__ import annotations

import time
from collections import defaultdict
from contextlib import contextmanager
from typing import Iterable, Sequence

import numpy as np
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_recall_fscore_support)

from ..system_metrics import peak_rss_mb as _process_peak_rss_mb


# ---------- classification ----------
def classification_report_dict(y_true: Sequence[str], y_pred: Sequence[str], labels: Sequence[str]) -> dict:
    p, r, f, s = precision_recall_fscore_support(y_true, y_pred, labels=list(labels), zero_division=0)
    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "macro_precision": float(np.mean(p)),
        "macro_recall": float(np.mean(r)),
        "macro_f1": float(f1_score(y_true, y_pred, labels=list(labels), average="macro", zero_division=0)),
        "n": len(y_true),
        "per_class": {l: {"precision": float(p[i]), "recall": float(r[i]), "f1": float(f[i]), "support": int(s[i])}
                      for i, l in enumerate(labels)},
    }


def confusion(y_true: Sequence[str], y_pred: Sequence[str], labels: Sequence[str]) -> dict:
    cm = confusion_matrix(y_true, y_pred, labels=list(labels))
    return {"labels": list(labels), "matrix": cm.tolist()}


def per_group_metrics(y_true: Sequence[str], y_pred: Sequence[str], groups: Sequence[str],
                      labels: Sequence[str]) -> dict[str, dict]:
    """Language-specific (or any subgroup) metrics. Subgroups with n<5 are flagged as unreliable."""
    idx: dict[str, list[int]] = defaultdict(list)
    for i, g in enumerate(groups):
        idx[g].append(i)
    out = {}
    for g, ii in sorted(idx.items()):
        yt = [y_true[i] for i in ii]
        yp = [y_pred[i] for i in ii]
        out[g] = {"n": len(ii), "accuracy": float(accuracy_score(yt, yp)),
                  "macro_f1": float(f1_score(yt, yp, labels=list(labels), average="macro", zero_division=0)),
                  "low_sample_warning": len(ii) < 5}
    return out


def error_analysis(texts: Sequence[str], y_true: Sequence[str], y_pred: Sequence[str],
                   langs: Sequence[str] | None = None, confidences: Sequence[float] | None = None) -> list[dict]:
    errs = []
    for i, (t, a, b) in enumerate(zip(texts, y_true, y_pred)):
        if a != b:
            errs.append({"text": t, "true": a, "pred": b,
                         "language": langs[i] if langs else None,
                         "confidence": round(float(confidences[i]), 4) if confidences is not None else None})
    return errs


def errors_to_markdown(errs: list[dict], title: str) -> str:
    lines = [f"# {title}", "", f"Total errors: {len(errs)}", ""]
    if errs:
        lines += ["| lang | true | pred | conf | text |", "|---|---|---|---|---|"]
        for e in errs:
            lines.append(f"| {e['language']} | {e['true']} | {e['pred']} | {e['confidence']} | {e['text'].replace('|', '/')} |")
    return "\n".join(lines) + "\n"


# ---------- retrieval ----------
def recall_at_k(ranked_ids: Sequence[Sequence[str]], relevant: Sequence[set[str]], k: int) -> float:
    """Fraction of queries with >=1 relevant id in the top-k (hit-rate form of Recall@K)."""
    if not ranked_ids:
        return 0.0
    hits = sum(1 for r, rel in zip(ranked_ids, relevant) if rel and set(r[:k]) & rel)
    denom = sum(1 for rel in relevant if rel)
    return hits / denom if denom else 0.0


def mrr(ranked_ids: Sequence[Sequence[str]], relevant: Sequence[set[str]]) -> float:
    total, n = 0.0, 0
    for r, rel in zip(ranked_ids, relevant):
        if not rel:
            continue
        n += 1
        for rank, cid in enumerate(r, 1):
            if cid in rel:
                total += 1.0 / rank
                break
    return total / n if n else 0.0


def citation_precision(cited: Sequence[Sequence[str]], relevant: Sequence[set[str]]) -> float:
    """Of all cited ids over answered queries, fraction that are gold-relevant."""
    tot = ok = 0
    for c, rel in zip(cited, relevant):
        for cid in c:
            tot += 1
            ok += cid in rel
    return ok / tot if tot else 0.0


def abstention_metrics(abstained: Sequence[bool], answerable: Sequence[bool]) -> dict:
    """Correct abstention = abstain on unanswerable. Hallucination proxy = answered while unanswerable."""
    a = np.array(abstained, dtype=bool)
    ans = np.array(answerable, dtype=bool)
    n_un = int((~ans).sum())
    n_ans = int(ans.sum())
    return {
        "n_answerable": n_ans, "n_unanswerable": n_un,
        "abstention_precision": float((a & ~ans).sum() / a.sum()) if a.sum() else None,
        "abstention_recall": float((a & ~ans).sum() / n_un) if n_un else None,
        "over_abstention_rate": float((a & ans).sum() / n_ans) if n_ans else None,
        "unsupported_answer_rate": float((~a & ~ans).sum() / n_un) if n_un else None,
    }


# ---------- latency / memory ----------
def peak_rss_mb() -> float:
    return _process_peak_rss_mb()


@contextmanager
def track(stats: dict):
    """with track(stats): ... -> stats['latency_ms'], stats['peak_rss_mb']."""
    t0 = time.perf_counter()
    try:
        yield
    finally:
        stats["latency_ms"] = (time.perf_counter() - t0) * 1000
        stats["peak_rss_mb"] = peak_rss_mb()


def latency_summary(ms: Iterable[float]) -> dict:
    a = np.array(list(ms), dtype=float)
    if a.size == 0:
        return {}
    return {"mean_ms": float(a.mean()), "p50_ms": float(np.percentile(a, 50)),
            "p95_ms": float(np.percentile(a, 95)), "n": int(a.size)}


# ---------- generated-text metrics (no external deps) ----------
def _toks(s: str) -> list[str]:
    import re
    from ..nlp.normalize import normalize_for_model
    return re.findall(r"[\w\u0600-\u06FF]+", normalize_for_model(s))


def token_f1(pred: str, ref: str) -> float:
    from collections import Counter
    p, r = Counter(_toks(pred)), Counter(_toks(ref))
    common = sum((p & r).values())
    if not common:
        return 0.0
    prec, rec = common / sum(p.values()), common / sum(r.values())
    return 2 * prec * rec / (prec + rec)


def rouge_l(pred: str, ref: str) -> float:
    """ROUGE-L F1 (longest common subsequence over tokens)."""
    a, b = _toks(pred), _toks(ref)
    if not a or not b:
        return 0.0
    prev = [0] * (len(b) + 1)
    for x in a:
        cur = [0]
        for j, y in enumerate(b, 1):
            cur.append(prev[j - 1] + 1 if x == y else max(prev[j], cur[-1]))
        prev = cur
    lcs = prev[-1]
    if not lcs:
        return 0.0
    p, r = lcs / len(a), lcs / len(b)
    return 2 * p * r / (p + r)


def chrf(pred: str, ref: str, max_n: int = 6, beta: float = 2.0) -> float:
    """chrF (character n-gram F-beta, averaged over n=1..max_n, whitespace removed), in [0,1]."""
    from collections import Counter
    a, b = "".join(pred.split()), "".join(ref.split())
    ps, rs = [], []
    for n in range(1, max_n + 1):
        ca = Counter(a[i:i + n] for i in range(len(a) - n + 1))
        cb = Counter(b[i:i + n] for i in range(len(b) - n + 1))
        if not ca or not cb:
            continue
        common = sum((ca & cb).values())
        ps.append(common / sum(ca.values()))
        rs.append(common / sum(cb.values()))
    if not ps:
        return 0.0
    p, r = sum(ps) / len(ps), sum(rs) / len(rs)
    if p + r == 0:
        return 0.0
    return (1 + beta ** 2) * p * r / (beta ** 2 * p + r)


def groundedness_proxy(answer: str, contexts: Sequence[str]) -> float:
    """LEXICAL proxy: fraction of the answer's content tokens that occur in the retrieved contexts.

    Strips citation markers and our synthetic-note suffix. High lexical overlap does NOT prove factual support
    (and paraphrased faithful answers score low); use an LLM/human judge for real faithfulness."""
    import re
    from ..rag.retrievers import content_tokens
    answer = re.sub(r"\[\d+\]", " ", answer.split("[Note:")[0])
    a = content_tokens(answer)
    if not a:
        return 0.0
    ctx = set(t for c in contexts for t in content_tokens(c))
    return sum(1 for t in a if t in ctx) / len(a)


# ---------- agreement / fairness-style diagnostics ----------
def cohen_kappa(a: Sequence[str], b: Sequence[str]) -> float:
    from sklearn.metrics import cohen_kappa_score
    return float(cohen_kappa_score(list(a), list(b)))


def parity_gap(by_group: dict[str, dict], key: str = "accuracy") -> dict:
    """Spread of a metric across groups (max - min). Groups with n<5 are excluded as unreliable."""
    vals = {g: m[key] for g, m in by_group.items() if m.get("n", 0) >= 5}
    if len(vals) < 2:
        return {"gap": None, "worst_group": None, "best_group": None, "note": "fewer than 2 groups with n>=5"}
    worst, best = min(vals, key=vals.get), max(vals, key=vals.get)
    return {"gap": round(vals[best] - vals[worst], 4), "worst_group": worst, "best_group": best}


def cross_lingual_consistency(y_pred: Sequence[str], families: Sequence[str]) -> float:
    """Share of translation families (same doc_group) whose members all received the SAME predicted label."""
    from collections import defaultdict
    d: dict[str, set] = defaultdict(set)
    for p, f in zip(y_pred, families):
        d[f].add(p)
    fam = [v for v in d.values()]
    return sum(1 for v in fam if len(v) == 1) / len(fam) if fam else 0.0
