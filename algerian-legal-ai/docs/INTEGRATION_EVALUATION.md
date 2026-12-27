# Integration verification

Verified locally on 2026-12-27. These checks show that components connect; they do not validate legal accuracy.

## Automated checks

- Python: `79 passed, 1 skipped` (`pytest tests -q`). Warnings include upstream deprecations.
- Arena: `npm run typecheck`, `npm run lint`, and `npm run build` all passed.
- Next.js `/api/health` returned `{"ok":true}`.

## Live local service checks

- FastAPI `/api/v1/health`: PostgreSQL source, database connected, 3,707 indexed passages, multilingual embedding enabled, local Qdrant enabled, reranker enabled, and XLM-RoBERTa intent checkpoint loaded. Gemini was unconfigured and disabled.
- `POST /api/v1/retrieval/search` with `method=rerank`: French and Arabic queries both returned Labour Law article 40 as the top passage. The returned passage language matched Arabic for the Arabic query.
- Arena `GET /api/search` called FastAPI for a global French query and returned the same PostgreSQL-backed Labour Law article 40 first. Document-filtered searches remain owner-scoped in Arena.
- `POST /api/v1/rag/query` in Arabic returned an extractive answer with three citations. This used PostgreSQL evidence and did not call Gemini.
- The Arena `/api/ask` streaming route was previously exercised against FastAPI and returned source and completion events with PostgreSQL-backed citations.
- XLM-RoBERTa `/api/v1/nlp/classify` returned a response from the loaded LoRA checkpoint. Its measured confidence for one greeting was 0.214; this is not a model-quality result.

## Quality limits and unverified items

- The LoRA checkpoint trained on bundled synthetic intent labels achieved macro-F1 **0.048** on 30 synthetic test examples. Do not treat this classifier as useful for product routing; low-confidence results must not block RAG.
- Retrieval checks above are spot checks, not precision/recall, MRR, or nDCG against a reviewed legal benchmark. Existing synthetic fixture metrics only test pipeline behavior.
- Gemini was not live-tested because no safe valid key is configured. The previously shared credential should be rotated. Provider timeout and failure response are covered by implementation and mocked tests, not a live provider call.
- No schema migration ran, and no document rows were deleted. Qdrant remains a rebuildable derived index.
