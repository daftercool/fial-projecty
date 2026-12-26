# Backend Architecture

## Architectural style

Use a **modular monolith** for the first release. One FastAPI deployment owns the HTTP API and application orchestration. Keep NLP/RAG components behind Python interfaces so they can later become separate workers/services without changing public API contracts.

Do not start with microservices. They add deployment, observability, networking and consistency costs before the domain boundaries are stable.

## Module boundaries

| Module | Responsibility | Must not own |
|---|---|---|
| `api/v1` | HTTP parsing, auth dependencies, status codes | Business logic |
| `schemas` | Contract-aligned Pydantic models | Database queries |
| `services` | Use cases and orchestration | Raw SQL / vendor SDK details |
| `repositories` | PostgreSQL persistence | HTTP response formatting |
| `models` | ORM entities | API serialization policy |
| `integrations` | Qdrant, Gemini, storage, OCR adapters | Domain decisions |
| `nlp` | Language, intent and domain inference | User/session persistence |
| `workers` | Long-running ingestion/indexing jobs | Public HTTP concerns |

## Canonical data ownership

- PostgreSQL: users, roles, refresh sessions, chat sessions, messages, feedback, document metadata, approval state, ingestion jobs, audit events, chunk metadata and version identifiers.
- Object storage: immutable original document files and derived extraction artifacts.
- Qdrant: embeddings and retrieval payloads. Treat it as a rebuildable index, not the legal record.
- Lexical search: PostgreSQL full-text search initially; BM25-compatible service can be introduced behind `LexicalRetriever`.

A Qdrant point must include stable `document_id`, `document_version`, `chunk_id`, `language`, `authority`, `article`, `page`, `approval_status` and content hash fields. Retrieval must filter to approved and current document versions.

## Service interfaces

Define Python protocols/interfaces before implementations:

- `LanguageClassifier.classify(text) -> Classification`
- `QueryNormalizer.normalize(text, language) -> NormalizedQuery`
- `DocumentExtractor.extract(file) -> ExtractedDocument`
- `Chunker.split(extracted_document) -> list[Chunk]`
- `EmbeddingProvider.embed(texts) -> vectors`
- `LexicalRetriever.search(query, filters, limit) -> list[Candidate]`
- `VectorRetriever.search(query_vector, filters, limit) -> list[Candidate]`
- `Reranker.rank(query, candidates) -> list[RankedCandidate]`
- `AnswerGenerator.generate(question, evidence, language) -> DraftAnswer`
- `CitationValidator.validate(answer, evidence) -> ValidatedAnswer`

Use dependency injection so tests can substitute deterministic fakes.

## Chat orchestration

The `ChatService` owns the use case and coordinates collaborators. The route handler must remain thin.

1. Resolve authenticated user and session ownership.
2. Persist user message.
3. Classify language, intent and domain.
4. Retrieve lexical and dense candidates in parallel where practical.
5. Fuse candidates using reciprocal-rank fusion (RRF).
6. Rerank top candidates.
7. Enforce evidence policy: minimum score, minimum independent evidence and approved/current status.
8. If evidence is inadequate, return `insufficient_evidence`.
9. Generate a draft answer using only selected evidence.
10. Validate citation IDs against the evidence set; reject unsupported citations.
11. Persist answer, citation references and trace metadata.
12. Return the contract response.

Never expose raw provider errors, prompts, secrets, internal chain-of-thought or private retrieval payloads to the client.

## Ingestion and re-indexing

Use a job state machine:

`queued -> extracting -> awaiting_review -> approved -> indexing -> completed`

Failure at any stage moves the job to `failed` with a safe error code and internal diagnostic log. Rejected documents never enter legal retrieval.

- Compute SHA-256 at upload.
- Validate MIME type using file content, not filename alone.
- Enforce upload size/page limits and malware scanning where available.
- Preserve headings, articles, paragraphs, page numbers and document identifiers.
- Chunk by legal structure (document/section/article) before token-size fallback.
- Store chunk text and provenance in PostgreSQL; write vector points to Qdrant.
- Use deterministic chunk IDs from document/version/ordinal/content hash.
- Re-indexing creates a new version and switches the active version only after successful indexing.
- Delete or deactivate old Qdrant points only after the new index is verified.

## Error and response conventions

- Use the exact `ErrorResponse` schema in the OpenAPI contract.
- Stable machine-readable error codes; human-readable messages.
- Include `request_id` in every error and structured log.
- `401`: unauthenticated; `403`: authenticated but not authorized; `404`: resource not found; `409`: state conflict; `422`: validation failure; `429`: rate limit; `5xx`: unexpected server failure.
- Do not reveal whether another user's private resource exists; return a consistent not-found/forbidden policy chosen by security review.

## Security and privacy

- Hash passwords with Argon2id or another reviewed password hashing scheme.
- Use short-lived access tokens and revocable refresh sessions.
- Enforce session ownership on every read/write route.
- Enforce role-based authorization on all `/admin/*` routes.
- Rate-limit login, chat and upload endpoints.
- Validate file signatures, size, extension and content.
- Store secrets in environment/secret manager, never in Git.
- Encrypt traffic in transit and storage at rest in deployed environments.
- Minimize personal data in prompts and logs; redact sensitive fields.
- Define retention/deletion behavior for messages, audio and uploaded documents.
- Maintain audit events for admin approval, rejection and re-index operations.
- Review applicable Algerian data-protection obligations, including Law 18-07, with qualified counsel before production.

## Observability

Structured logs should include request ID, route, status, latency, authenticated user ID (internal identifier only), session ID and service timings. Do not log raw legal questions, full documents, access tokens or private audio by default.

Track:
- API latency/error rate and dependency health.
- Retrieval latency, candidate counts and reranker latency.
- Evidence sufficiency / abstention rate.
- Citation validation failures.
- Per-language answer quality and retrieval recall.
- Ingestion job duration/failure rate and indexing lag.

## Testing layers

- Unit: services, validators, chunking, evidence threshold.
- Contract: response bodies and status codes match OpenAPI.
- Integration: PostgreSQL, Qdrant and storage adapters.
- Security: cross-user session access, non-admin admin routes, upload validation.
- RAG quality: Recall@k, MRR/nDCG, citation precision, answer faithfulness, abstention correctness.
- E2E: upload -> approve -> index -> retrieve -> chat -> citation display.
