# Experiments and evidence

Evidence summarized here is present in `reports/` and `IMPLEMENTATION_STATUS.md`. The full test suite was rerun on 2026-12-26 using the project-local Python 3.14.4 runtime. Experiment metrics below use synthetic data and must not be presented as legal-domain quality.

## Classification baseline

TF-IDF + Logistic Regression, test `n=30`: accuracy **0.367**, macro-F1 **0.343**. Per-language test accuracy: Arabic 0.333, Arabizi 0.333, Darja 0.167, English 0.500 and French 0.500. Six labels have support five each in the reported test split. See `reports/tfidf_test_metrics.json` and `reports/error_analysis_tfidf_test.md`.

## Retrieval and chunking

On 16 synthetic queries against fictional Arabic/French bike-sharing documents, BM25 legal-aware and fixed chunking both report Recall@3 **0.889** and MRR **0.889**. Citation precision is 0.421 for legal-aware chunks and 0.500 for fixed chunks. Legal-aware answer overlap scores are inflated by extractive copying and are not faithfulness measures. Seven queries are unanswerable; reported abstention recall is 0.571 and unsupported-answer rate is 0.429. The threshold was tuned using the same small fixture according to the project status, so results are optimistic. Full details and language breakdown are in `reports/rag_retrieval_results.json`.

## Pending experiments

| Experiment | Status | Blocker / next evidence |
|---|---|---|
| Pretrained multilingual encoder full fine-tuning vs LoRA | Pending | Hugging Face checkpoint unavailable in previous run; use same frozen group split and suitable compute. |
| Dense and hybrid retrieval with a real multilingual encoder | Pending | Model weights/access; evaluate against reviewed real-document gold IDs. |
| Gemini answer and abstention smoke test | Pending | API key and network; mocks do not establish live provider operation. |
| Human-reviewed Arabic/French retrieval set | Pending | Human source and answerability review; current fixture is synthetic. |
| Grounding/hallucination review on actual law | Pending | Verified sources and independent reviewers; citation presence alone is insufficient. |
| Cross-language retrieval (Arabic query/French source and reverse) | Not established | Existing fixture has small synthetic language slices and no adequate cross-language gold set. |

## Reproduction

See `README.md` for baseline and RAG commands. Record environment, exact command, data hash, configuration and result JSON. After restoring Qdrant, `.venv\Scripts\python.exe -m pytest tests -q` completed: **82 passed, 36 warnings**. The Qdrant in-memory adapter is covered; live service persistence/restart is still pending. The system `python.exe` and `py.exe` launchers remain inaccessible.
