# Architecture audit and integration status

Last verified: 2026-12-27. This describes the current local implementation, not a production readiness claim.

## Applications and data flow

- `interface/` is the primary Arena Next.js app. Its app routes and server libraries handle upload, document extraction/chunking (`src/lib/ingest.ts`), PostgreSQL persistence, search UI and conversation history. `src/lib/answer.ts` calls FastAPI for unscoped legal questions when `LEGALAI_API_URL` is set; document-scoped requests continue through Arena's local path so private owner-scoped documents are not exposed to the unscoped API.
- `src/legalai/api/app.py` builds the FastAPI service. `default_state()` reads passages from PostgreSQL through `src/legalai/data/postgres.py`, then builds BM25 and optional dense indexes. The API currently reads the public corpus (`owner_id IS NULL`) only. PostgreSQL remains canonical; `data/qdrant/` stores rebuildable vectors.
- FastAPI retrieval is exposed by `POST /api/v1/retrieval/search`; source-grounded answering is exposed by `POST /api/v1/rag/query`. Arena maps returned citation IDs back to PostgreSQL records and persists the answer and citations in its conversation tables.

## Retrieval and models

- BM25 lexical retrieval is available without a model. Dense retrieval uses `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`; hybrid combines lexical and dense candidates. Optional reranking uses `cross-encoder/mmarco-mMiniLMv2-L12-H384-v1`.
- Qdrant is optional and can use local persistent storage (no Docker required). `POST /api/v1/index/rebuild` recreates the vector index from PostgreSQL. Dense, hybrid, or rerank calls return an error when their required components are unavailable instead of silently becoming BM25.
- XLM-RoBERTa LoRA intent classification is implemented. A local checkpoint was trained from the repository's synthetic intent data; measured macro-F1 was 0.048 on the small synthetic test split. This result is not suitable evidence of useful intent classification.
- Gemini generation is optional and requires a valid `GEMINI_API_KEY`. It is disabled in the local configuration. If a requested Gemini call fails, the API returns 502 rather than presenting a different extractive result as successful generation. The Gemini client has a 45-second request timeout and the existing service retries transient/invalid structured output.

## Preservation and access boundaries

- Arena's PostgreSQL documents and passages are the source of truth. Integration did not require schema migration or deletion of existing rows. FastAPI's database access in `src/legalai/data/postgres.py` is read-only.
- Arena's extraction and chunking pipeline remains the sole writer. Rebuild vectors after corpus or embedding-model changes.
- The global FastAPI index only includes public passages. Private owner-scoped documents continue through Arena's local document-scoped answer route. Do not remove this boundary without adding authenticated visitor identity and matching Qdrant filters.
- PostgreSQL, Qdrant, model downloads, and Gemini credentials are separate readiness conditions. Check `/api/v1/health`, `/api/v1/health/database`, `/api/v1/health/vector-db`, and `/api/v1/health/llm`.

## Remaining limitations

- The legal corpus provenance and coverage have not been independently validated. Passing integration checks do not establish legal accuracy.
- Gemini has not been tested live because no safe, valid local key is configured. A key pasted in chat must be rotated before use.
- The XLM-RoBERTa experiment's measured score is poor and the labels are synthetic. Language detection remains heuristic.
- The local API has no authentication and should not be exposed outside the developer machine. Qdrant is a local derived index, not an additional source of truth.
- Automated retrieval evaluations remain based on small synthetic fixtures; no human-reviewed Algerian legal benchmark or answer faithfulness result is available.
