# SAHLA project audit

Audit date: 2026-12-26. Scope: files present in this workspace. The workspace has no `.git` directory, so a Git working-tree status could not be obtained. The repository appears to be an existing research prototype, not a production implementation of the separate contract-first blueprint.

## Summary

The project contains a Python/FastAPI research prototype, a static React demo, synthetic NLP and RAG fixtures, trained TF-IDF artifacts, evaluation reports, optional Gemini and Hugging Face integrations, and 21 PDFs under `data/raw` (11 `A`-prefixed, 10 `F`-prefixed). It does not contain processed chunks for those PDFs. PDF extraction, source authenticity, provenance, text quality, language pairing, and article preservation have not been measured in this environment. The README statement that no legal documents are verified is inconsistent with the raw directory; the corpus report records the distinction between files present and verified/indexed legal evidence.

| Area | Status | Evidence and gap | Priority | Validation |
|---|---|---|---|---|
| Repository / change state | Partially implemented | Project files are present; `.git` is absent here, so user changes and branch status cannot be audited. | P0 | Run `git status --short --branch` in the actual checkout. |
| Legal corpus | Partially implemented | 21 PDF files in `data/raw`; source, authority, text extraction, and legal authenticity unverified. | P0 | Verify official provenance and run the inventory/extraction workflow. |
| Extraction / OCR | Implemented but untested here | PyMuPDF extraction; scanned or empty PDFs raise an error; no OCR. | P0 | Run extraction per file, inspect pages and failures, add OCR only if needed. |
| Arabic/French processing | Implemented but untested here | Cleaning, heuristic language detection, Arabic normalization, bilingual article parsing. | P0 | Compare extracted text to source pages and preserve originals. |
| Chunking | Implemented but untested here | Legal/article-aware and fixed-size strategies; chunk records carry document IDs and offsets. Page-level provenance is not carried through the current schema. | P1 | Validate article boundaries and metadata after real extraction. |
| Embeddings | Partially implemented | Optional multilingual sentence-transformer; model configured as `paraphrase-multilingual-MiniLM-L12-v2`; no real model run recorded. | P1 | Run on available model weights; record model revision and dimension. |
| Database / vector store | Partially implemented | Research prototype uses in-memory BM25, a Qdrant HTTP adapter and chunk JSONL persistence. No PostgreSQL repository or migrations. Qdrant adapter behavior is mocked in unit tests; no live Qdrant service was available. | P1 | Start `docker compose up -d qdrant`; validate persistence/restart and retrieval against an isolated collection. |
| Retrieval | Implemented but partly untested | BM25 measured on synthetic fixture; dense/hybrid/reranker code exists, with real encoder path pending. | P1 | Separate real-corpus retrieval benchmark, Arabic/French/cross-language. |
| Answer generation / citations / abstention | Implemented but partly untested | Extractive default; optional generator; citations refer to retrieved chunks; synthetic corpus warning. Citation correctness and legal support on real sources are unmeasured. | P1 | Add reviewed answerable/unanswerable examples and citation audit. |
| Gemini | Implemented but untested against provider | Adapter tests use mocked transport; no credentials or live smoke-test result in evidence. | P1 | Mock suite, then real public-document smoke test when configured. |
| Labelled NLP data | Partially implemented | 195 synthetic intent examples and grouped splits; no human-reviewed legal-domain-labelled dataset. | P0 | Annotate and review real examples; preserve synthetic flag and split by family. |
| TF-IDF baseline | Implemented and previously measured | Synthetic test `n=30`, accuracy 0.367, macro-F1 0.343 in `reports/tfidf_test_metrics.json`. This is a pipeline check, not a real-data claim. | P0 | Reproduce when Python is available; evaluate reviewed data. |
| Transformer / LoRA training | Partially implemented | Encoder full/LoRA scripts and SFT configs exist. Real pretrained checkpoint comparison is pending; previous attempt reports unavailable Hugging Face access. | P0 | Run full and LoRA with identical split on a machine with model access; record hardware and metrics. |
| Retrieval evaluation | Implemented on synthetic data | 16 synthetic benchmark queries; BM25 legal/fixed chunking results exist. No reviewed real-law benchmark. | P1 | Build held-out, reviewed bilingual set with verified relevant chunk IDs. |
| Backend API | Implemented (prototype) | Routes in `src/legalai/api/app.py`; does not implement `contracts/openapi.yaml` target API. No auth, session persistence or approval workflow. | P1 | Execute API tests and OpenAPI comparison when runtime is available. |
| Frontend | Implemented | Static React/HTM application in `web/`, served by FastAPI. Existing status document reports a prior browser walkthrough; not repeated in this audit. | P1 | Run app and validate Arabic RTL, sources, error and abstention states. |
| Configuration / secrets | Implemented | Pydantic settings and `.env.example`; no real credentials committed in the example. | P1 | Check local `.env` privately and do not print it; test missing-provider behavior. |
| Automated tests | Implemented and passed | `.venv\Scripts\python.exe -m pytest tests -q`: 82 passed, 36 warnings on Python 3.14.4 (2026-12-26). System launchers `python.exe` and `py.exe` remain inaccessible. | P0 | Use the project-local interpreter; rerun after code changes. |
| Reproducibility | Partially implemented | Seeds, configs, scripts and machine-readable reports exist; reports have synthetic scope and some environment-specific pending blockers. | P1 | Record environment, exact command, data version and output for every new run. |

## Implemented checklist and order

- [x] Inspect repository layout, existing README, project docs, dependencies, routes, data files, reports, and model files.
- [x] Identify prototype versus production blueprint boundary.
- [x] Inventory raw corpus files without claiming extraction or source verification.
- [x] Record the runtime/test blocker and distinguish historical from current evidence.
- [x] Produce corpus, architecture, API, dataset, annotation, training, experiment, demo, final report, presentation, and remaining-task documentation.
- [ ] Verify legal provenance and extract all 21 PDFs; inspect every failed/empty file.
- [ ] Validate and persist real-corpus chunks; benchmark retrieval on reviewed questions.
- [x] Restore project-local Python runtime and execute test suite: 82 passed, 36 warnings.
- [ ] Obtain pretrained model access and suitable hardware; run full versus LoRA experiments.
- [ ] Obtain Gemini credentials/network if a provider smoke test is required.

## Important boundaries

The `contracts/openapi.yaml` and `docs/blueprint/*` material describes a target API with authentication, PostgreSQL, approval gates and versioned documents. The current app is a separate prototype with different route paths and behavior. The API contract report documents the routes that exist today and links the target contract; this audit does not claim they are aligned.

No current experiment demonstrates legal answer quality. The measured classification and retrieval artifacts use synthetic data. The raw PDF count is a file inventory only, not evidence that the PDFs are authentic official legislation or successfully indexed.
