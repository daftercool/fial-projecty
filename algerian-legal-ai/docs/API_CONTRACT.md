# FastAPI contract used by Arena

Base URL for local development: `http://127.0.0.1:8000`. JSON endpoints use Pydantic schemas in `src/legalai/schemas.py`; FastAPI's generated OpenAPI document is available at `/openapi.json` and interactive docs at `/docs`.

## Health

- `GET /api/v1/health`: process, enabled features, loaded intent model and index summary.
- `GET /api/v1/health/database`: confirms the PostgreSQL passage source can be read.
- `GET /api/v1/health/vector-db`: confirms dense/Qdrant availability and vector count (503 if disabled).
- `GET /api/v1/health/llm`: reports whether Gemini is configured. This is configuration status, not a live provider check.

## Retrieval and answering

`POST /api/v1/retrieval/search`

```json
{"query":"Quelle est la durée du congé annuel ?","top_k":8,"method":"rerank"}
```

`method` is `bm25`, `dense`, `hybrid`, or `rerank`. Returns an array of `{chunk, score, method}`. Dense-dependent methods return 503 if their encoder/index/reranker is unavailable; they do not silently become BM25.

`POST /api/v1/rag/query`

```json
{"query":"Question juridique","top_k":5,"method":"hybrid","use_gemini":false}
```

Returns `{answer, abstained, confidence, citations, method, generator, language, latency_ms}`. Citations identify PostgreSQL-backed chunks. Gemini generation is optional; if explicitly requested but unconfigured, returns 503. If provider generation fails, returns 502 instead of substituting an extractive answer.

Arena's server route calls this answer endpoint for global unscoped questions and persists the answer/citations in its own conversation tables. Arena keeps its existing document-scoped path for private uploads. FastAPI's current PostgreSQL index is public corpus only; it does not accept a visitor identity.

## NLP and indexing

- `POST /api/v1/nlp/analyze` accepts `{"text":"..."}` and returns language plus heuristic scores.
- `POST /api/v1/nlp/classify` accepts `{"text":"..."}` and returns predicted intent, confidence, probabilities, language, and model; 503 if no trained checkpoint exists.
- `POST /api/v1/index/rebuild` reloads canonical PostgreSQL passages and rebuilds BM25/Qdrant indexes. It writes no PostgreSQL data.

The unversioned `/documents/upload` and `/documents/process` routes are retained for the separate legacy `/demo/` research UI. They process into local raw/JSONL files and do not update Arena's PostgreSQL source of truth. Arena must continue using its own PostgreSQL-backed upload/processing routes.

Errors use standard FastAPI JSON `{detail: ...}`. This local service has no authentication and must not be exposed to untrusted networks.
