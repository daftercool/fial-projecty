# Current prototype API contract

This document describes `src/legalai/api/app.py` and `src/legalai/schemas.py`. The current routes are the contract for the research prototype. `contracts/openapi.yaml` is a distinct future production blueprint and is not implemented by this app; see `docs/blueprint/ALIGNMENT.md`.

Base URL: `http://localhost:8000`. Interactive OpenAPI UI: `/docs` when the app starts. JSON bodies use the Pydantic schemas in `src/legalai/schemas.py`; unknown fields follow Pydantic defaults. Empty required text is rejected by validation. Exact error bodies are FastAPI standard validation/error responses unless noted.

| Method and path | Purpose | Request | Success response | Errors / notes |
|---|---|---|---|---|
| `GET /health` | Liveness and configured feature state | None | `HealthResponse`: `status`, `rag_enabled`, `gemini_enabled`, `gemini_configured`, `index_chunks`, `intent_model_loaded`, optional `intent_model_name`, `safety_filter` | `200`; does not imply external provider readiness |
| `GET /reports` | Return experiment report artifacts for the demo | None | Report data assembled from report files | `200`; report values include pending/synthetic results |
| `POST /nlp/detect-language` | Detect language | `{ "text": string }`, 1–10000 chars | `{ "language": Language, "scores": {string:number} }` | `422` invalid body |
| `POST /nlp/classify-intent` | Classify request intent | `{ "text": string }`, 1–10000 chars | `{ "intent": Intent, "confidence": number, "probabilities": object, "language": Language, "model": string }` | `422` invalid body; no legal-domain prediction |
| `POST /rag/query` | Retrieve evidence and answer | `{ "query": string, "top_k": 1..20 (default 5), "method": "bm25"|"dense"|"hybrid" (default hybrid), "use_gemini": boolean|null }` | `{ "answer", "abstained", "confidence", "citations": Citation[], "method", "generator", "language", "latency_ms" }` | `422` invalid body; dense/hybrid may fall back to BM25 if no encoder configured; Gemini unavailable/error behavior depends on adapter and fallback |
| `POST /chat` | Safety/intent shortcuts plus optional RAG/Gemini answer | `{ "message": string, "method": ..., "use_rag": boolean|null, "use_gemini": boolean|null, "top_k": 1..20 }` | `{ "reply", "intent", "language", "rag_used", "gemini_used", "abstained", "citations", "safety_blocked", "safety_category" }` | `422` invalid body; stateless; not a session API |
| `POST /documents/upload` | Save a file in raw directory | multipart `file` | `{ "filename", "stored_path", "sha256", "size_bytes" }` | `400` empty file; `413` over 20 MiB; `415` unsupported extension; no authentication or quarantine/review |
| `POST /documents/process` | Extract and index selected/all raw files | `{ "filenames": string[]|null, "is_synthetic": boolean }` | `{ "processed": string[], "failed": object, "n_chunks": integer, "pii_warnings": object }` | `200` with per-file failures; no admin approval/version lifecycle |

## Shared values

`Language`: `ar`, `darja`, `arabizi`, `fr`, `en`, `mixed`, `unknown`.

`Intent`: `legal_question`, `document_request`, `procedure_info`, `complaint`, `small_talk`, `out_of_scope`.

`Citation`: `chunk_id`, `doc_id`, `title`, optional `article_number`, `score`, `snippet`, `is_synthetic`.

## Example

Request:

```json
{
  "query": "Question grounded in the currently indexed documents",
  "top_k": 3,
  "method": "bm25"
}
```

Response shape (values illustrative, not a claim about a real legal answer):

```json
{
  "answer": "The available documents do not contain enough information to answer this reliably.",
  "abstained": true,
  "confidence": 0.0,
  "citations": [],
  "method": "bm25",
  "generator": "extractive",
  "language": "en",
  "latency_ms": 0.0
}
```

The app does not currently expose document listing/details or a separate retrieval-only endpoint. Do not claim conformance with the target OpenAPI contract: authentication, readiness, sessions, approved-document filtering, versioned citations, admin review, feedback and voice routes are missing. Citation presence does not establish legal correctness.
