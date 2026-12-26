# Three-Member Work Plan

## Working agreement

- Contract-first: all public API changes start in `contracts/openapi.yaml`.
- Each task has one directly responsible owner and a reviewer.
- No one merges breaking contract changes without agreement from all three.
- Keep modules isolated behind interfaces and use mocks until integration.
- Work in short vertical slices; integrate continuously instead of waiting until the end.

## Workstreams

### A — AI / NLP / RAG (Member 1)

**Owns:** `nlp/`, `rag/`, AI evaluation and model artifacts.

Tasks:
1. Define classification output schema with backend owner.
2. Build language identification for Arabic, Darja, Arabizi, French, English and mixed input.
3. Establish TF-IDF/linear or pretrained baseline for intent/domain classification.
4. Fine-tune XLM-RoBERTa with LoRA; record memory, time and per-language metrics.
5. Implement PDF extraction with OCR fallback and extraction quality checks.
6. Implement legal-structure-aware chunking and provenance.
7. Benchmark multilingual embeddings; implement dense retrieval.
8. Implement lexical retrieval, RRF and multilingual reranking.
9. Define evidence threshold and abstention policy using a labelled evaluation set.
10. Provide `AnswerGenerator` adapter integration and citation validation.
11. Deliver reproducible evaluation reports and regression tests.

**Deliverables:** Python package interfaces, model cards/configs, dataset documentation, retrieval benchmark, multilingual/error analysis.

### B — Backend / Platform (Member 2)

**Owns:** `backend/`, `contracts/openapi.yaml`, database migrations, deployment.

Tasks:
1. Maintain OpenAPI contract and Pydantic schemas.
2. Bootstrap FastAPI, settings, dependency injection and error handling.
3. Implement PostgreSQL schema, migrations and repository layer.
4. Implement authentication, roles, refresh-token revocation and ownership checks.
5. Implement chat session/message use cases.
6. Integrate AI/NLP/RAG interfaces into ChatService.
7. Implement document upload, approval workflow and ingestion job tracking.
8. Implement object storage and Qdrant adapters.
9. Implement admin endpoints, audit events and readiness checks.
10. Add rate limits, structured logs, privacy controls and tests.
11. Dockerize API and dependencies; document deployment.

**Deliverables:** running API, migrations, adapters, security tests, contract tests and deployment instructions.

### C — Frontend / Integration (Member 3)

**Owns:** `frontend/` and client-side integration.

Tasks:
1. Generate or type API client from OpenAPI contract.
2. Implement authentication and session management.
3. Implement chat session list and conversation history.
4. Implement chat composer, streaming/loading state if later contracted, and error handling.
5. Render citations with document title, authority, article/page and excerpt.
6. Render explicit insufficient-evidence/abstention states.
7. Implement public document search/detail.
8. Implement admin upload, document review/approval and job status views.
9. Implement feedback UI.
10. Add voice recording/transcription UI only when endpoint and permissions are ready.
11. Add E2E tests for core user journeys.

**Deliverables:** usable client, typed API integration, citation UX, admin workflows and E2E tests.

## Milestones and integration gates

| Milestone | Member 1 | Member 2 | Member 3 | Gate |
|---|---|---|---|---|
| M0 Contract | Agree AI payloads | Publish OpenAPI + data model | Review UI needs | Contract approved |
| M1 Skeleton | Stub AI interfaces | API, DB, auth, health | App shell + API client | Client can authenticate |
| M2 Chat slice | Mock retrieval/classifier | Chat endpoint + persistence | Chat UI | User message round-trip |
| M3 Ingestion | Extract/chunk/index functions | Upload + job state + approval | Admin upload/review UI | Approved doc indexed |
| M4 Grounded RAG | Hybrid retrieval + rerank + evidence | Orchestration + citation validation | Citation display | End-to-end cited answer |
| M5 Quality | LoRA + evaluation | Monitoring + security | Feedback + error states | Quality/security review |
| M6 Release | Model/eval docs | Deployment + runbook | E2E + UX polish | Release checklist passed |

## Definition of done per task

- Contract impact reviewed.
- Code is in the correct owned module.
- Unit tests added and passing.
- Integration behavior documented.
- No secrets or real personal data committed.
- PR includes purpose, test evidence and known limitations.
- Owner obtains review from at least one other member.

## Pull request rules

- Branch names: `feat/<area>-<short-name>`, `fix/<area>-<short-name>`, `docs/<short-name>`.
- Keep PRs focused and small.
- Never silently change a response schema.
- Breaking changes require an OpenAPI versioning decision.
- Merge only after CI passes and a reviewer approves.
