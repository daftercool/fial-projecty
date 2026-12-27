# SAHLA Legal AI project guide

## Application boundaries

- `interface/` is the primary Arena Next.js application and the user-facing interface. Preserve its design and use its existing route conventions.
- `src/legalai/` is the canonical Python/FastAPI NLP and RAG service. It reads canonical passage rows from PostgreSQL and builds retrieval indexes; it is not the document ingestion writer.
- Arena owns primary-app upload, extraction, chunking, PostgreSQL passage writes, and conversation persistence. FastAPI owns NLP/RAG orchestration. Do not create another ingestion path for Arena.
- FastAPI `/documents/upload` and `/documents/process` remain only for the separate legacy research demo; they write local raw/JSONL files, not shared PostgreSQL. Do not use them from Arena or describe them as the canonical ingestion path.
- `frontend/` is a legacy duplicate and `web/` is a research demo. Do not add product features there. Do not delete or migrate them until behavior and data are verified and documented.

## Data, privacy, and providers

- PostgreSQL is the source of truth for documents, passages, conversations, messages, and metadata. Never reset or delete records. Back up before any schema/data migration; none is required for the current integration.
- Qdrant contains rebuildable derived vectors. Rebuild from PostgreSQL after corpus/model changes. Do not claim dense quality from connectivity checks alone.
- FastAPI's current shared index contains public passages only. Private document-scoped questions stay in Arena's owner-scoped path. Do not widen access without validated visitor identity and matching vector filters.
- Gemini is optional, the only configured answer-generation provider, and must be explicitly enabled with a local key. Provider failure must be surfaced, not silently replaced with another answer.
- No Qwen generation. XLM-RoBERTa LoRA intent checkpoint is an experiment trained on synthetic labels with poor measured macro-F1 (0.048); do not treat it as product-ready.
- Never commit secrets. Keep Python configuration in ignored `.env` and Arena settings in ignored `interface/.env.local`.

## Development and verification

- Start FastAPI from the repository root with `PYTHONPATH=src` and `uvicorn legalai.api.app:app_factory --factory --host 127.0.0.1 --port 8000`; start Arena from `interface/` with `npm run dev`.
- API schemas are in `src/legalai/schemas.py`; the current contract is `docs/API_CONTRACT.md`. Keep docs and API behavior aligned.
- Python tests live in `tests/`. When the task requests verification, run `.venv\Scripts\python -m pytest tests -q` with `PYTHONPATH=src`. Arena checks are `npm run typecheck`, `npm run lint`, and `npm run build` from `interface/`.
- Keep synthetic evaluation clearly labeled; do not present it as legal accuracy. Report unconfigured providers and missing reviewed benchmarks accurately.
- Read `interface/AGENTS.md` and relevant Next.js docs under `interface/node_modules/next/dist/docs/` before changing Next.js code.
