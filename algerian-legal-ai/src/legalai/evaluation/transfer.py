"""Cross-language / dialect transfer experiments (leave-one-language-out) and code-switching evaluation."""
from __future__ import annotations

from collections import defaultdict
from typing import Callable

from .metrics import classification_report_dict, parity_gap


def leave_one_language_out(rows: list[dict], make_model: Callable[[], object], labels: list[str],
                           min_test: int = 5) -> dict:
    """Train on all languages except L, test on L. `make_model()` returns an object with fit(texts, labels)->self
    and predict(texts). Reports accuracy / macro-F1 per held-out language (transfer to an unseen variety)."""
    langs = sorted({r["language"] for r in rows})
    out = {}
    for lg in langs:
        tr = [r for r in rows if r["language"] != lg]
        te = [r for r in rows if r["language"] == lg]
        if len(te) < min_test or not tr:
            continue
        m = make_model().fit([r["text"] for r in tr], [r["label"] for r in tr])
        pred = m.predict([r["text"] for r in te])
        rep = classification_report_dict([r["label"] for r in te], pred, labels)
        out[lg] = {"n": len(te), "accuracy": rep["accuracy"], "macro_f1": rep["macro_f1"]}
    return {"per_held_out_language": out, "parity": parity_gap(out)}


def evaluate_by_tag(model, rows: list[dict], labels: list[str], tag_key: str = "mix") -> dict:
    """Evaluate on code-switched rows and break results down by mixing type (e.g. darja-fr, arabizi-fr, ar-en)."""
    pred = model.predict([r["text"] for r in rows])
    groups: dict[str, list[int]] = defaultdict(list)
    for i, r in enumerate(rows):
        groups[r.get(tag_key, "untagged")].append(i)
    overall = classification_report_dict([r["label"] for r in rows], pred, labels)
    by = {}
    for g, ii in sorted(groups.items()):
        yt = [rows[i]["label"] for i in ii]
        yp = [pred[i] for i in ii]
        by[g] = {"n": len(ii), "accuracy": sum(a == b for a, b in zip(yt, yp)) / len(ii)}
    return {"overall": {"n": overall["n"], "accuracy": overall["accuracy"], "macro_f1": overall["macro_f1"]}, "by_mix_type": by}
