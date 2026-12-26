"""Import a public Hugging Face classification dataset into this project's JSONL format (text, label, language).
Check the dataset's LICENCE and terms of use before using it. UNTESTED against the live Hub in the dev sandbox (no access).

  python scripts/import_hf_dataset.py --name <hf/dataset> --text-col text --label-col label --language ar --out-dir data/real
Writes intents_{train,val,test}.jsonl with a label-stratified, duplicate-free split; then use compare_finetuning.py --data-dir data/real
"""
from __future__ import annotations

import argparse, json, random, sys  # noqa: E401
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from legalai.data.contamination import internal_duplicates  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True); ap.add_argument("--config", default=None); ap.add_argument("--text-col", default="text")  # noqa: E702
    ap.add_argument("--label-col", default="label"); ap.add_argument("--language", default="unknown"); ap.add_argument("--max-rows", type=int, default=20000)  # noqa: E702
    ap.add_argument("--out-dir", default=str(ROOT / "data/real")); ap.add_argument("--seed", type=int, default=42)  # noqa: E702
    a = ap.parse_args()
    from datasets import load_dataset
    ds = load_dataset(a.name, a.config)
    rows = []
    for split in ds:
        feat = ds[split].features.get(a.label_col)
        names = getattr(feat, "names", None)
        for i, r in enumerate(ds[split]):
            if len(rows) >= a.max_rows: break  # noqa: E701
            lab = names[r[a.label_col]] if names else str(r[a.label_col])
            rows.append({"id": f"{a.name.replace('/', '_')}-{split}-{i}", "text": str(r[a.text_col]), "label": lab, "language": a.language, "synthetic": False})
    dup = {j for _, j in internal_duplicates([r["text"] for r in rows])}
    rows = [r for i, r in enumerate(rows) if i not in dup]
    by = defaultdict(list)
    for r in rows: by[r["label"]].append(r)  # noqa: E701
    rnd = random.Random(a.seed); parts = {"train": [], "val": [], "test": []}  # noqa: E702
    for lab, rs in by.items():
        rnd.shuffle(rs); n = len(rs); nt, nv = max(1, int(.15 * n)), max(1, int(.15 * n))  # noqa: E702
        parts["test"] += rs[:nt]; parts["val"] += rs[nt:nt + nv]; parts["train"] += rs[nt + nv:]  # noqa: E702
    out = Path(a.out_dir); out.mkdir(parents=True, exist_ok=True)
    for s, rs in parts.items():
        (out / f"intents_{s}.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rs) + "\n", encoding="utf-8")
    print({s: len(r) for s, r in parts.items()}, f"removed {len(dup)} duplicates; source licence: CHECK {a.name} on the Hub")


if __name__ == "__main__":
    main()
