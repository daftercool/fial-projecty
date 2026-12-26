# Implementation status

Historical implementation status recorded 2026-12-20. On 2026-12-26, the full suite was rerun on Windows with the project-local Python 3.14.4 environment: **82 passed, 36 warnings** using `.venv\Scripts\python.exe -m pytest tests -q`. Earlier CPU/RAM figures below are historical. The system `python.exe` and `py.exe` launchers remain inaccessible; use `.venv`.

The 2026-12-20 status records `huggingface.co` and `generativelanguage.googleapis.com` as blocked from its dev sandbox. No current live connectivity check was made.

**Corpus inventory correction (2026-12-26):** 21 PDFs are now present in `data/raw/` (11 `A`-prefixed and 10 `F`-prefixed), while `data/processed/` has no extracted chunks. Their provenance and text have not been verified. This supersedes statements below that no raw legal PDFs exist, but does not establish that they are official or usable legal sources. See `docs/DATA_CORPUS_REPORT.md`.

## Tests
`python -m pytest tests -q` → **82 passed** (includes a real 2-step TRL+PEFT+MLflow LoRA run on a tiny *random* Llama:
verifies API compatibility only, says nothing about quality). API verified separately against a live uvicorn server.

## Priority status
| P | Area | Status |
|---|---|---|
| 1 | Foundation (config, schemas, logging, exceptions, deps, README) | DONE |
| 2 | Dataset engineering (PDF/DOCX/TXT extraction, cleaning, Arabic/Arabizi normalization, language ID, article extraction, group-aware splits, JSONL validation, synthetic starter set, guidelines) | DONE (no OCR; language ID is heuristic) |
| 3 | NLP baselines | TF-IDF+LR **DONE & MEASURED**. Embedding+LR, zero-shot transformer, HF generator: code written, **NOT RUN** (no weights) |
| 4 | RAG (chunking, BM25, dense, hybrid RRF/weighted, Qdrant + in-memory, reranker hook, citations, abstention, extractive generator) | DONE. BM25 path measured. Dense/hybrid/Qdrant tested with a **fake hash encoder only** (not semantic); reranker untested |
| 5 | Gemini module (JSON validation, retry, privacy guard, question gen, paraphrase, teacher data, judge, error classification) | DONE, tested with **mock transport only**; never called the real API |
| 6 | LoRA/QLoRA/full training prep | DONE; hardware-gated. Only tiny-random LoRA executed. QLoRA/full never executed |
| 7 | Evaluation (accuracy/P/R/macro-F1, Recall@K, MRR, citation precision, abstention/hallucination proxy, per-language, latency/RSS, faithfulness interface, benchmark templates, 6-system comparator) | DONE; faithfulness = interface only (null until a judge is supplied) |
| 8 | FastAPI (all 7 endpoints, validation, independent RAG/Gemini toggles, upload hardening) | DONE |
| 9 | Tests + docs | DONE |
| + | Demo web app (React, served at `/demo`) | DONE; walked through in a headless browser (load docs, FR/AR/off-topic chat, NLP tools), 0 console errors. Not tested on mobile widths or other browsers |

## Added in the brief-alignment pass
| Brief requirement | Implementation | State |
|---|---|---|
| Fine-tuned Transformer, full vs LoRA (accuracy, memory, time) | `training/train_encoder.py`, `scripts/compare_finetuning.py`, `EncoderIntentClassifier` (auto-used by the API once `models/intent_encoder` exists) | Code tested on a tiny random BERT (both modes, save/load). **Not run on a real pretrained model** (no HF access): PENDING |
| Large model prompting-only baseline | `nlp/prompted.py`, `scripts/prompted_baseline.py` | Tested with mock transport; PENDING (no key) |
| Code-switching / dialect transfer | 24-sentence synthetic code-switched set, `mixed` language label, leave-one-language-out, `scripts/eval_robustness.py` | MEASURED (TF-IDF, synthetic) |
| Hallucination / no-evidence study | `evaluation/hallucination.py`, near-miss unanswerable queries, threshold sweep | MEASURED (BM25, synthetic); LLM-judge PENDING |
| ROUGE-L / chrF / token-F1, groundedness proxy | `evaluation/metrics.py`, in `evaluate_rag` | MEASURED vs 9 synthetic reference answers (inflated for extractive answers; stated in report) |
| Annotation agreement | `scripts/compute_agreement.py` (Cohen's kappa) | tool only; no real annotations |
| Leakage / duplicates | `data/contamination.py`, `scripts/check_leakage.py` | 0 leakage in starter splits; pretraining contamination cannot be checked |
| Fairness / safety / privacy | language parity gap, cross-lingual consistency, rule-based safety filter + probes, PII scan on upload | MEASURED (tiny); filter is keyword-based and limited |
| Public HF datasets | `scripts/import_hf_dataset.py` | written, **untested against the Hub** |
| Data sheet | `docs/DATASHEET.md` | template; to be completed with real data |
| Usable app integrated | Experiments tab + safety/PII/method/mixed-language UI | verified in headless browser incl. 390px width |
| Run blocked experiments | `notebooks/run_experiments.ipynb` | written, **not executed** |

Findings worth noting (synthetic data, tiny n): the abstention gate lets 43% of near-miss unanswerable questions through at the default threshold (raising it trades this for over-abstention); the TF-IDF model transfers poorly to held-out Arabizi/English (≈0.4 accuracy) but well between Arabic and Darja (≈0.92, shared script); language ID flags only 58% of code-switched sentences as mixed.

## Measured results (ALL on SYNTHETIC data; pipeline checks, not performance claims)
- TF-IDF+LR intent, synthetic test split n=30 (5 unseen request families × 6 classes, each in 5 languages): accuracy 0.367, macro-F1 0.343 (val: 0.400 / 0.365). Weakest on Darja (acc 0.17). Low by construction: the group split puts every translation of a request in one split, so a lexical model cannot transfer across languages from 135 training rows. Not evidence about real-world difficulty.
- BM25 RAG on a fictional 2-document corpus (14 chunks), 12 synthetic queries, k=3: Recall@3 0.889, MRR 0.889, abstention recall 1.0, over-abstention 0.111, citation precision 0.421 (system cites top 3 chunks; usually 1 is gold). The one miss is an English query over a FR/AR corpus (expected for lexical retrieval). Abstention threshold was set on these same queries, so these numbers are optimistic.

## Pending (not run, with blocker)
Embedding baseline, zero-shot transformer, dense/hybrid retrieval with real encoder, base LLM, fine-tuned model, all "+RAG" generation systems, Gemini systems, faithfulness scores, LoRA vs QLoRA vs full comparison. Blockers: HF access, Gemini key, GPU. See `reports/system_comparison.md`.

## Not implemented / known gaps
- No real Algerian legal corpus (Journal Officiel etc.) and no real annotated user data; benchmark templates are empty.
- No OCR for scanned PDFs (raises a clear `ExtractionError`).
- Language ID and Darja/Arabizi handling are heuristic word lists; Arabizi→Arabic is a lossy hint, not transliteration.
- Fairness/privacy experiments (research Q8): only the PII guard exists; no fairness evaluation code.
- Domain-transfer and dialect-transfer experiments: infrastructure (per-language metrics, group splits) only.
- Privacy guard is regex-based; it cannot detect names or addresses.
- API has no authentication or rate limiting; uploads are written to `data/raw`.

## Files
Source: `src/legalai/**` (~2.3k lines). Scripts: `scripts/*.py`. Tests: `tests/*.py` (~1.1k lines incl. scripts count). Configs: `configs/{lora,qlora,full_ft}.yaml`. Docs: `README.md`, `DECISIONS.md`, `NEXT_STEPS.md`, `docs/ANNOTATION_GUIDELINES.md`, `docs/TESTED_VERSIONS.txt`. Reports: `reports/`.
