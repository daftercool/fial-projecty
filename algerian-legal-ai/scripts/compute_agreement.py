"""Inter-annotator agreement (Cohen's kappa) between two annotation JSONL files keyed by `id`.
  python scripts/compute_agreement.py annotator_a.jsonl annotator_b.jsonl [--field label]
"""
from __future__ import annotations

import argparse, json, sys  # noqa: E401
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from legalai.evaluation.metrics import cohen_kappa  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument("a"); ap.add_argument("b"); ap.add_argument("--field", default="label")  # noqa: E702
    x = ap.parse_args()
    load = lambda p: {r["id"]: r[x.field] for r in (json.loads(l) for l in open(p, encoding="utf-8") if l.strip())}  # noqa: E731
    A, B = load(x.a), load(x.b)
    ids = sorted(set(A) & set(B))
    if len(ids) < 2:
        raise SystemExit("need >=2 items annotated by both")
    k = cohen_kappa([A[i] for i in ids], [B[i] for i in ids])
    agree = sum(A[i] == B[i] for i in ids) / len(ids)
    print(f"items={len(ids)} raw_agreement={agree:.3f} cohen_kappa={k:.3f} (missing in one file: {len(set(A) ^ set(B))})")


if __name__ == "__main__":
    main()
