"""Train/val/test leakage check (exact + near-duplicate). Exit code 1 if leakage is found. Output: reports/leakage_report.md"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
from legalai.data.contamination import find_overlap, internal_duplicates  # noqa: E402
from legalai.training.train_encoder import load_rows  # noqa: E402


def main() -> int:
    d = ROOT / "data/synthetic"
    sp = {s: load_rows(d / f"intents_{s}.jsonl") for s in ("train", "val", "test")}
    lines = ["# Leakage report", "", "Checks duplication inside our data only. Contamination of a pretrained model's own corpus cannot be checked here and must be discussed as a limitation.", ""]
    bad = 0
    for s, r in sp.items():
        dup = internal_duplicates([x["text"] for x in r]); bad += len(dup)
        lines.append(f"- internal duplicates in {s}: {len(dup)}")
    for a, b in (("train", "val"), ("train", "test"), ("val", "test")):
        ov = find_overlap([x["text"] for x in sp[a]], [x["text"] for x in sp[b]]); bad += len(ov)
        lines.append(f"- {a} vs {b}: {len(ov)} exact/near-duplicate pairs")
        for o in ov[:5]:
            lines.append(f"  - {o.kind} ({o.similarity}): `{sp[a][o.train_index]['text']}` ~ `{sp[b][o.test_index]['text']}`")
    gs = {s: {r.get('doc_group') for r in sp[s]} for s in sp}
    for a, b in (("train", "val"), ("train", "test"), ("val", "test")):
        lines.append(f"- translation-family groups shared between {a} and {b}: {len(gs[a] & gs[b])}"); bad += len(gs[a] & gs[b])
    lines.append("\nRESULT: " + ("LEAKAGE FOUND" if bad else "no leakage detected"))
    (ROOT / "reports" / "leakage_report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines)); return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
