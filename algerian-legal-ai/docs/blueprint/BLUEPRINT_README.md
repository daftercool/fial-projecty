# Algerian Legal AI — Backend Blueprint

Contract-first backend architecture for an Algerian legal and administrative assistant supporting Arabic, Algerian Darja, Arabizi, French and English.

## 1. Non-negotiable engineering rules

1. **The repository is the source of truth.** Read this repository's contract and docs before implementing or changing an interface.
2. `contracts/openapi.yaml` is the API contract. Do not invent routes, request fields, response fields, status codes or error formats outside it.
3. A contract change must be proposed first, reviewed by the backend owner and reflected in the OpenAPI file before implementation.
4. Legal answers must be grounded in approved documents and retrievable source passages stored/indexed by this system. Gemini is a generation component, not a legal source of truth.
5. Every factual legal claim returned to a user must have source citations. If evidence is insufficient, return an explicit abstention rather than guessing.
6. Qdrant is a retrieval index, not the canonical document registry. PostgreSQL owns document metadata, approval state, users and conversations.
7. Never commit secrets, private user documents, model weights or production data.

## 2. Stack

| Layer | Choice |
|---|---|
| HTTP API | Python, FastAPI, Pydantic v2 |
| Canonical metadata | PostgreSQL |
| Vector retrieval | Qdrant |
| Original files | Local storage for development; MinIO-compatible object storage for deployment |
| Extraction | PyMuPDF; Tesseract OCR fallback |
| NLP | Transformers, PyTorch, XLM-RoBERTa |
| Fine-tuning | PEFT / LoRA |
| Embeddings | Multilingual E5 or BGE-M3 (benchmark before locking) |
| Retrieval | BM25 + dense retrieval + reciprocal-rank fusion |
| Reranking | Multilingual cross-encoder |
| Answer generation | Gemini adapter; provider can be replaced behind an interface |
| Tests | Pytest + HTTPX |
| Deployment | Docker Compose |

## 3. High-level flow

```text
Client (web / voice)
       |
       v
FastAPI /api/v1
       |
       +--> Auth + rate limiting + validation
       |
       +--> Conversation service
       |       |
       |       +--> NLP service (language / intent / domain)
       |       |
       |       +--> Retrieval service
       |       |       +--> PostgreSQL FTS / BM25
       |       |       +--> Qdrant dense search
       |       |       +--> RRF fusion
       |       |       +--> multilingual reranker
       |       |
       |       +--> Evidence gate (approved sources only)
       |       |
       |       +--> LLM adapter (Gemini)
       |       |
       |       +--> citation validator + abstention policy
       |
       +--> PostgreSQL (users, sessions, messages, documents, audit)
       +--> Qdrant (derived chunk vectors)
       +--> Object storage (original PDFs)
```

### Document ingestion flow

```text
Admin uploads official document
  -> validate file type / size / checksum
  -> store original file
  -> create PostgreSQL document record (pending)
  -> extract text (PDF text layer; OCR fallback)
  -> normalize and preserve structure
  -> split into article-aware chunks
  -> attach provenance metadata
  -> admin reviews and approves
  -> embed approved chunks
  -> index in Qdrant + lexical index
  -> mark document indexed
```

A document must not be retrievable for legal answers until it has been approved and successfully indexed. Re-indexing must be idempotent and version-aware.

## 4. Repository layout

```text
algerian-legal-ai/
├── README.md
├── contracts/
│   └── openapi.yaml              # API source of truth
├── docs/
│   ├── backend-architecture.md
│   ├── data-model.md
│   ├── security-and-privacy.md
│   ├── ingestion-and-indexing.md
│   └── team-work-plan.md
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/                 # config, security, errors, logging
│   │   ├── api/v1/               # route handlers only
│   │   ├── schemas/              # Pydantic request/response models
│   │   ├── models/               # SQLAlchemy ORM models
│   │   ├── repositories/         # persistence operations
│   │   ├── services/             # use cases / orchestration
│   │   ├── integrations/         # Qdrant, Gemini, storage, OCR
│   │   ├── nlp/                  # classifier / language detection adapters
│   │   └── workers/              # ingestion and indexing jobs
│   ├── migrations/
│   ├── tests/
│   └── pyproject.toml
├── nlp/
│   ├── datasets/
│   ├── training/
│   ├── evaluation/
│   └── README.md
├── rag/
│   ├── ingestion/
│   ├── retrieval/
│   ├── evaluation/
│   └── README.md
├── frontend/
├── infra/
│   ├── docker/
│   └── nginx/
├── .env.example
├── .gitignore
└── docker-compose.yml
```

If the repository already has a different layout, preserve its existing conventions and map these responsibilities into the current structure. Do not perform a wholesale restructure without team agreement.

## 5. API groups

All routes are versioned under `/api/v1`. The full schemas, parameters, response shapes and status codes are in [`contracts/openapi.yaml`](contracts/openapi.yaml).

| Group | Routes | Owner |
|---|---|---|
| Health | `GET /health`, `GET /ready` | Backend |
| Auth | register, login, refresh, logout, me | Backend |
| Chat | create/list sessions, send message, get history | Backend + AI |
| NLP | classify text, detect language | AI/NLP |
| Retrieval | retrieve evidence for a query | AI/RAG |
| Documents | list/get documents; admin upload, approve, reindex | Backend + RAG |
| Feedback | submit and read feedback | Backend |
| Voice | transcribe audio (optional integration) | AI/NLP |
| Admin | review queue, ingestion job status | Backend + RAG |

### Chat request lifecycle

1. Authenticate the caller and verify session ownership.
2. Validate the request and persist the user message.
3. Detect language, domain and intent.
4. Retrieve from approved, indexed documents only.
5. Fuse lexical and dense results, then rerank.
6. Apply the evidence threshold and minimum evidence policy.
7. If evidence is insufficient, abstain and do not ask the LLM to invent an answer.
8. Otherwise call the configured LLM with only the question and selected evidence.
9. Validate that citations refer to retrieved, approved chunks.
10. Persist the assistant answer, citations, model metadata and latency.
11. Return the response using the exact contract schema.

## 6. Team split — three members

### Member 1 — AI / NLP / RAG
- Language identification for Arabic, Darja, Arabizi, French and English.
- Intent/domain classification and baseline evaluation.
- XLM-RoBERTa fine-tuning with LoRA; compare against baseline.
- PDF extraction, OCR fallback, normalization and article-aware chunking.
- Embeddings, BM25, hybrid retrieval, reranking and citation provenance.
- Retrieval benchmark, hallucination/abstention tests and multilingual error analysis.
- Deliver stable Python interfaces and tests; do not change API schemas unilaterally.

### Member 2 — Backend / Platform
- Own FastAPI application, OpenAPI contract and Pydantic schemas.
- PostgreSQL models, migrations, repositories and transaction boundaries.
- Auth, authorization, session ownership, rate limits and audit logging.
- Qdrant/storage/Gemini integration adapters and orchestration services.
- Admin document lifecycle, background jobs, health/readiness and deployment.
- Contract tests, integration tests, observability and security controls.

### Member 3 — Frontend / Product integration
- Build UI against the OpenAPI contract, not guessed backend behavior.
- Auth flow, chat sessions, chat interface and citation/source viewer.
- Upload/review interface for authorized administrators.
- Feedback, loading/error/abstention states and responsive UX.
- Voice interaction UI only when the transcription endpoint is available.
- API integration tests / mock server and end-to-end acceptance tests.

### Shared ownership
- Contract changes require review from all three members.
- Member 1 owns AI quality; Member 2 owns API and data integrity; Member 3 owns UX and client integration.
- All members review security/privacy and legal-source provenance.
- Merge only tested work through pull requests.

## 7. Suggested delivery order

| Phase | Deliverable | Acceptance condition |
|---|---|---|
| 0. Contract freeze | OpenAPI + architecture + data model | All three approve request/response shapes |
| 1. Skeleton | FastAPI, config, DB, Qdrant, Docker | `/health` and `/ready` work |
| 2. Vertical slice | Auth + one chat session + mocked retrieval | UI can send a message and render a response |
| 3. Ingestion | Upload, extract, review, approve, index | Approved document produces traceable chunks |
| 4. RAG | Hybrid retrieval + reranker + evidence gate | Every answer citation resolves to approved chunk |
| 5. NLP | Language/intent model + LoRA experiments | Evaluation report includes per-language results |
| 6. Hardening | Privacy, audit, tests, monitoring | No cross-user access; failure modes tested |
| 7. Release | Deployment + operator documentation | Reproducible setup from README |

## 8. Definition of done

- Contract updated before implementation when an interface changes.
- Unit and integration tests pass.
- Authorization and ownership checks are tested.
- No secret or real personal data in Git.
- Legal answers cite approved source passages; insufficient evidence triggers abstention.
- Ingestion preserves document title, authority, identifier, date, article, page and source URL where available.
- Frontend handles loading, empty, validation, authentication, server-error and abstention states.
- README setup steps work on a clean environment.

## 9. Local development

1. Copy `.env.example` to `.env` and set local credentials.
2. Start dependencies with `docker compose up -d`.
3. Install backend dependencies from `backend/pyproject.toml`.
4. Run database migrations.
5. Start the API with the command documented by the backend package.
6. Open `/docs` for the interactive OpenAPI UI.
7. Run tests before opening a pull request.

Never commit `.env`. Keep credentials and uploaded legal documents out of source control unless the repository explicitly contains approved public fixtures.
