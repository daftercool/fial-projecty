# Local development

## Requirements

- Node.js 20.9+ and npm for Arena.
- Python 3.12 and a PostgreSQL database initialized with the Arena schema.
- Internet access on first run when model weights are not cached.
- Qdrant can use local persistent storage; Docker is not needed for this setup.
- Gemini is optional. Keep a rotated, valid key in the ignored root `.env`; never commit it.

## Configuration

Copy `.env.example` to `.env` and set `DATABASE_URL` to the existing PostgreSQL database. Set the same URL in `interface/.env.local` with:

```dotenv
DATABASE_URL=postgresql://...
LEGALAI_API_URL=http://127.0.0.1:8000
LEGALAI_RETRIEVAL_METHOD=rerank
```

The root `.env` controls FastAPI. For dense retrieval and reranking, enable `ENABLE_DENSE=true` and `ENABLE_RERANKER=true`; first startup loads the named models and local Qdrant data is stored under `QDRANT_PATH`. `ENABLE_GEMINI=true` only after setting a valid `GEMINI_API_KEY`. The app reports each dependency separately in health endpoints.

## Install and start

From the repository root in PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -e ".[dev,dense,qdrant,gemini]"
Copy-Item .env.example .env
cd interface
npm ci
cd ..
```

Edit both local env files as described above. Start the app from the repository root with:

```powershell
./start-local.ps1
```

The script checks PostgreSQL, starts only services that are not already listening, and writes startup logs under ignored `logs/`. To run services in visible terminals, start FastAPI from the root:

```powershell
$env:PYTHONPATH = 'src'
.\.venv\Scripts\python -m uvicorn legalai.api.app:app_factory --factory --host 127.0.0.1 --port 8000
```

Then start Arena in another terminal with `cd interface; npm run dev`.

Open <http://localhost:3000/>. FastAPI docs are at <http://127.0.0.1:8000/docs>. PostgreSQL data is not reset or migrated by these commands.

## Checks

```powershell
# root
$env:PYTHONPATH = 'src'
.\.venv\Scripts\python -m pytest tests -q
# interface
cd interface
npm run typecheck
npm run lint
npm run build
```

Check `GET /api/v1/health`, `/api/v1/health/database`, `/api/v1/health/vector-db`, and `/api/v1/health/llm`. Verify retrieval with `POST /api/v1/retrieval/search`. A passing integration check does not establish legal correctness.

## Data and reindexing

Arena remains the only document extraction/chunking writer. FastAPI reads canonical passage rows from PostgreSQL. Qdrant is a derived index; after approved corpus or embedding model changes, call `POST /api/v1/index/rebuild`. Do not run database reset/drop commands. Back up PostgreSQL before any future schema migration; this integration needs no schema migration.

## Known limitations

- The intent checkpoint trained from bundled synthetic labels scored macro-F1 0.048 on its small synthetic test split.
- Gemini is not live-tested until a valid rotated key is configured.
- FastAPI is local-only and unauthenticated. Do not expose it publicly.
- Private document-scoped answering remains in Arena to preserve owner boundaries; the shared FastAPI index includes public passages only.
