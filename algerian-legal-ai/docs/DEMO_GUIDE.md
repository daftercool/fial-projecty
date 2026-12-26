# Demo guide

## Start

From the project root, install core requirements in a Python 3.10+ virtual environment, then run:

```bash
python -m pip install -r requirements.txt
python -m uvicorn legalai.api.app:app_factory --factory --port 8000
```

Open `http://localhost:8000/` (redirects to `/demo/`). The FastAPI app was previously smoke-tested on port 8000; use `.venv\Scripts\python.exe` if the system Python launcher is unavailable.

## Start the integrated Next.js interface

The new interface lives in `frontend/` and requires Node.js/npm plus PostgreSQL. Start the existing database container with `docker compose up -d postgres`. Copy `frontend/.env.local.example` to `frontend/.env.local`, then run from the `frontend/` directory:

```bash
npm install
npm run dev
```

Open `http://localhost:3000/`. The app applies its Drizzle migrations and initializes its own law corpus on startup. Its `/api/*` routes are currently independent of the FastAPI service on port 8000. The source interface folder is preserved at `C:\Users\Dafter\Desktop\fial projecty\interface`.

Node.js and npm were not available in the current environment, so the Next.js dependency install, typecheck and build remain unverified.

## Safe demonstration flow

1. Load the synthetic demo documents using the UI control. Keep their synthetic label visible.
2. Ask a French question that matches a fixture passage and show the returned passage citation.
3. Ask an Arabic question from the fixture if the same document is loaded; inspect the original snippet and language display.
4. Ask an unrelated or unsupported question and show abstention.
5. Open the experiment view and explain that MEASURED synthetic values are pipeline checks; PENDING items are not results.

Do not use the unverified PDFs in `data/raw` for a public legal answer demonstration. The current upload/process endpoint has no review or approval workflow. Do not enter personal data. Keep Gemini disabled unless a valid key is configured and a live smoke test has been completed.

## Troubleshooting

- `python` is unavailable: install/activate a supported Python environment and verify `python --version`.
- Import errors: install `requirements.txt` from the activated environment.
- Empty retrieval: confirm synthetic fixture documents are loaded; explain the abstention.
- Dense falls back to BM25: optional encoder/model weights are not configured or loaded.
- Gemini unavailable: verify `GEMINI_API_KEY`, `ENABLE_GEMINI`, network and quota without printing the key.
- Arabic display: check a modern browser and ensure the UI renders RTL text; browser/device coverage is not currently revalidated.
