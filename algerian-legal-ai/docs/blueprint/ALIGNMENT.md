# Blueprint alignment: current prototype vs. contract-first backend

The blueprint (`contracts/openapi.yaml`, `docs/*.md`, `docker-compose.yml`) describes the TARGET production backend.
The code in `src/legalai/` is the working research prototype (NLP, RAG, evaluation, demo UI). They are **not yet the same
system**: the prototype's API does not follow the contract, and the blueprint rule "do not invent routes outside the
contract" is currently violated by the prototype's routes. This file is the gap list.

## Contract defects found (propose a fix to the backend owner; do not silently edit)
1. `POST /admin/documents/{document_id}/reindex` → `409` refs `#/components/responses/ConflictError`, which does not exist
   (only the schema `ConflictError` and the response `Conflict` exist). Likely intended: `#/components/responses/Conflict`.
2. `Language` enum uses `darija` / `ar-DZ`; the prototype uses `darja` / `ar`. Pick one vocabulary before training labels are frozen.
3. `ChatMessageResponse.status` has no value for "blocked by safety filter" other than `refused`; confirm `refused` is the intended mapping.
4. `Classification` requires `domain`; the prototype classifier predicts intent only (no domain labels exist yet).
5. Several operations omit error responses their docs imply (e.g. `POST /chat/sessions` has no 401; `/nlp/classify`, `/retrieval/search`, `/feedback` have no 401/422).
6. `.gitignore` in the blueprint had a leading space on its first line (` .env`), which makes git ignore nothing; the merged file fixes it.

## Route mapping (prototype → contract)
| Prototype | Contract | Gap |
|---|---|---|
| `GET /health` | `GET /api/v1/health` (`status, service, version`) | prefix + response shape; `/ready` missing |
| `POST /chat` | `POST /api/v1/chat/sessions/{id}/messages` | no sessions, no persistence, no auth; response shape differs (`status`: answered / insufficient_evidence / refused) |
| `POST /rag/query` | `POST /api/v1/retrieval/search` | response shape differs |
| `POST /nlp/classify-intent` + `/nlp/detect-language` | `POST /api/v1/nlp/classify` (language + intent + domain + confidence) | merge into one; add domain |
| `POST /documents/upload` + `/process` | `POST /api/v1/admin/documents` (202 + IngestionJob), approve, reindex, jobs | no admin role, no review/approve step, no versions, no jobs |
| — | auth (register/login/refresh/logout/me), feedback, voice, `GET /documents` | not implemented |

## Principle gaps (blueprint §1 / security doc)
- **Approval gate:** prototype indexes anything uploaded; blueprint requires admin approval before a document is retrievable.
- **Storage:** prototype keeps chunks in a JSONL file + in-memory index; blueprint: PostgreSQL canonical, Qdrant derived, object storage for originals.
- **Evidence gate / citation validation:** prototype abstains on lexical coverage and cites top chunks; blueprint requires validating that every citation refers to retrieved approved chunks of the exact document version.
- **Provenance:** prototype chunks carry doc_id, article, char offsets; blueprint also needs authority, identifier, date, page, source_url, version, content hash.
- **OCR:** blueprint expects a Tesseract fallback; prototype raises an error on scanned PDFs.
- **Retrieval:** blueprint wants BM25 + dense + RRF + multilingual cross-encoder reranker (prototype has all as code, only BM25 measured). Embedding choice: benchmark multilingual E5 vs BGE-M3 (not run).
- **Model:** blueprint names XLM-RoBERTa + LoRA; the encoder fine-tuning code takes any HF model name (`--model xlm-roberta-base`), not yet run.
- **Security:** no auth, ownership checks, rate limits, audit log or Argon2id in the prototype.

## Suggested integration path (each step small and testable)
1. Fix the contract defects above (backend owner), freeze the contract.
2. Add `backend/` skeleton per the blueprint; implement `/health`, `/ready`, auth.
3. Wrap the prototype modules behind the blueprint's interfaces (`LanguageClassifier`, `Chunker`, `LexicalRetriever`, `AnswerGenerator`, `CitationValidator`) so `src/legalai` becomes the `nlp/` + `rag/` packages.
4. Implement ingestion with the approval state machine, then chat sessions on top of it.
5. Point the React demo at the contract routes (the `web/` app currently calls the prototype routes).
