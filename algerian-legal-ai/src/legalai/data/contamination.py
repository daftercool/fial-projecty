"""Train/test leakage detection: exact and near-duplicate texts across splits.

Detects duplication INSIDE our data. It cannot detect contamination of a pretrained model's own training corpus
(unknowable for most public models); that limit must be stated whenever results are reported.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Sequence

from ..nlp.normalize import normalize_for_model

_NONWORD = re.compile(r"[^\w\u0600-\u06FF]+")


def _canon(text: str) -> str:
    return _NONWORD.sub(" ", normalize_for_model(text)).strip()


def _ngrams(s: str, n: int = 5) -> set[str]:
    s = s.replace(" ", "_")
    return {s[i:i + n] for i in range(max(len(s) - n + 1, 1))}


def jaccard(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if (a or b) else 0.0


@dataclass
class OverlapPair:
    train_index: int
    test_index: int
    similarity: float
    kind: str  # "exact" | "near"


def find_overlap(train: Sequence[str], test: Sequence[str], *, near_threshold: float = 0.8) -> list[OverlapPair]:
    tr_c = [_canon(t) for t in train]
    tr_g = [_ngrams(c) for c in tr_c]
    out: list[OverlapPair] = []
    for j, t in enumerate(test):
        c = _canon(t)
        g = _ngrams(c)
        for i, (tc, tg) in enumerate(zip(tr_c, tr_g)):
            if c == tc:
                out.append(OverlapPair(i, j, 1.0, "exact"))
            else:
                sim = jaccard(g, tg)
                if sim >= near_threshold:
                    out.append(OverlapPair(i, j, round(sim, 3), "near"))
    return out


def internal_duplicates(texts: Sequence[str]) -> list[tuple[int, int]]:
    seen: dict[str, int] = {}
    dup = []
    for i, t in enumerate(texts):
        c = _canon(t)
        if c in seen:
            dup.append((seen[c], i))
        else:
            seen[c] = i
    return dup
