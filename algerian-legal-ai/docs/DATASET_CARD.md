# Dataset card

## Current contents

The current intent classification examples are synthetic, authored starter examples in `data/synthetic/intents_*.jsonl`. The existing project datasheet reports 195 intent examples (39 question families with Arabic, Darja, Arabizi, French and English variants), six intent labels, and 24 separate synthetic code-switched examples. The test split represented in `reports/tfidf_test_metrics.json` has 30 rows. These counts describe the existing project artifacts; validate them again when the Python runtime is restored.

The legal-like RAG fixture contains fictional bike-sharing regulation texts in French and Arabic. `data/benchmarks/retrieval_fixture.jsonl` contains 16 synthetic evaluation questions. Safety probes and language templates are synthetic. No human-reviewed legal question dataset or verified legal answer corpus is established by the current evidence. The 21 PDFs in `data/raw` are unverified source files, not labelled examples.

## Intended use

Exercise data validation, grouped splitting, classification, retrieval, abstention and demo behavior. It is not suitable for estimating real-world legal-domain classification or legal answer quality. Do not use the synthetic documents as law or present outputs as legal advice.

## Collection and annotation

Starter rows are hand-written/synthetic, not real user logs and not human-annotated claims. The six labels are request intents (`legal_question`, `document_request`, `procedure_info`, `complaint`, `small_talk`, `out_of_scope`), not legal subject domains. Label guidance and group-splitting rules are in `docs/ANNOTATION_GUIDE.md` and the existing `docs/ANNOTATION_GUIDELINES.md`.

## Splits and leakage

The project uses `doc_group` for family-aware grouped splits, with seed 42 in the documented workflow. The split is intended to keep translations/paraphrases of one request family together. The reported starter split leakage check is zero; this does not test pretraining contamination and must not be generalized to future data.

## Known limitations and risks

- Small synthetic sample, with no representative user distribution.
- Language variety and dialect quality are unverified; language identification is heuristic.
- Synthetic translations can make multilingual comparisons artificial.
- Intent classes are not balanced evidence of real request frequencies.
- No inter-annotator agreement exists for the synthetic set; the agreement script is a tool, not evidence of a completed annotation study.
- Legal topics are not represented as a verified domain taxonomy.
- Model metrics from these data are pipeline checks only.

## Access and maintenance

Data are local to the project. Check each source's terms and licensing before redistribution. For new real data, record source, authoring/collection method, language, family ID, reviewer, review state, consent/privacy handling and licence. Never add identifiable user details. Keep synthetic, pending-review and approved human-reviewed sets separate.
