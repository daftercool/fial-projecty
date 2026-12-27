# Algerian Legal AI (research prototype)

Multilingual (Arabic / Darja / Arabizi / French / English) legal **information** assistant: NLP baselines, a modular
RAG pipeline with citations and abstention, an optional Gemini teacher module, LoRA/QLoRA training preparation,
an evaluation framework and a FastAPI service. **Not legal advice.**

> **Data status (audited 2026-12-26):** `data/raw/` contains 21 PDFs (11 `A`-prefixed and 10 `F`-prefixed),
> but their provenance and contents have not been verified and none are extracted into `data/processed/`.
> Do not treat them as approved legal evidence. The bundled intent examples and RAG fixtures are synthetic;
> their metrics validate pipeline behavior only, not legal performance. See `docs/DATA_CORPUS_REPORT.md`,
> `docs/PROJECT_AUDIT.md`, and `docs/EXPERIMENTS.md`.

## Active application
`interface/` is the primary Arena Next.js application. It owns document upload, extraction, chunking, PostgreSQL writes, and conversation persistence. `src/legalai/` is the FastAPI NLP/RAG service; it reads the shared PostgreSQL passage corpus and builds a rebuildable Qdrant vector index. Arena chat uses the FastAPI RAG endpoint for global legal questions and retains its existing local path for document-scoped/private uploads. See [the architecture audit](docs/ARCHITECTURE_AUDIT.md) and [local development guide](docs/DEVELOPMENT.md).

## Install
```bash
python -m venv .venv
python -m pip install -e ".[dev,dense,qdrant,gemini]"
copy .env.example .env
cd interface
npm ci
```
Use the same `DATABASE_URL` in root `.env` and `interface/.env.local`. PostgreSQL is required. Qdrant can use persistent local storage, so Docker is optional.

## Commands
| Task | Command | Needs |
|---|---|---|
| Tests | `python -m pytest tests -q` | core (+optional for training smoke test) |
| Build synthetic intent data + splits | `python scripts/build_starter_dataset.py` | core |
| TF-IDF intent baseline | `python scripts/train_baseline.py --model tfidf` | core |
| Embedding + LR baseline | `python scripts/train_baseline.py --model embedding` | sentence-transformers + HF download |
| Zero-shot transformer inference | `python scripts/train_baseline.py --model zeroshot` | same |
| Ingest corpus + retrieval ablations | `python scripts/ingest_and_eval_rag.py [--dense] [--corpus DIR --real]` | core (`--dense`: HF download) |
| Compare the 6 systems | `python scripts/compare_systems.py` | core (reports PENDING where blocked) |
| Full fine-tuning vs LoRA (encoder) | `python scripts/compare_finetuning.py --model distilbert-base-multilingual-cased` | HF download; GPU recommended |
| Prompted large-model baseline | `python scripts/prompted_baseline.py` | `GEMINI_API_KEY` |
| Code-switching + language transfer | `python scripts/eval_robustness.py` | core |
| Hallucination study + threshold sweep | `python scripts/hallucination_study.py` | core (+Gemini judge optional) |
| Leakage / safety+fairness / agreement | `python scripts/check_leakage.py` · `eval_safety.py` · `compute_agreement.py A B` | core |
| Import a public HF dataset | `python scripts/import_hf_dataset.py --name ...` | HF; check licence |
| Run everything on a GPU | `notebooks/run_experiments.ipynb` (Colab) | upload the zip |
| Gemini teacher data | `python scripts/generate_teacher_data.py` | `GEMINI_API_KEY` + network |
| SFT data (document-level split) | `python scripts/build_sft_data.py --source teacher\|template` | — |
| Training dry run (hardware check) | `python -m legalai.training.train_sft --config configs/lora.yaml --dry-run` | torch |
| LoRA / QLoRA / full FT | same with `configs/{lora,qlora,full_ft}.yaml` | GPU (QLoRA/full: CUDA required; gated) |
| API | `python -m uvicorn legalai.api.app:app_factory --factory --host 127.0.0.1 --port 8000` (docs at `/docs`) | from root with `PYTHONPATH=src` |
| MLflow UI | `mlflow ui --backend-store-uri sqlite:///mlflow.db` | mlflow |

## Start the application
From the repository root, start FastAPI with `$env:PYTHONPATH='src'; .venv\Scripts\python -m uvicorn legalai.api.app:app_factory --factory --host 127.0.0.1 --port 8000` (PowerShell). In a second terminal, run `cd interface; npm run dev`. Open <http://localhost:3000/>. See `docs/DEVELOPMENT.md` for configuration and checks.

## API
`GET /health` · `POST /chat` · `POST /rag/query` · `POST /documents/upload` · `POST /documents/process` ·
`POST /nlp/detect-language` · `POST /nlp/classify-intent`. The unversioned `/documents/upload` and `/documents/process` routes belong only to the legacy research demo and write local JSONL, not Arena shared PostgreSQL. RAG and Gemini are independent switches
(`ENABLE_RAG`, `ENABLE_GEMINI`, per-request `use_rag` / `use_gemini`). A requested Gemini call that fails returns an explicit error; it is not reported as a successful extractive answer. Arena owns ingestion and persists documents/passages to PostgreSQL; FastAPI reads them for retrieval.

## Layout
`src/legalai/` — `nlp/` (normalization, language ID, classifiers) · `data/` (extraction, article parsing, JSONL, splits) ·
`rag/` (chunking, BM25/dense/hybrid, Qdrant, pipeline) · `gemini/` (service, privacy guard, generator) ·
`training/` (hardware gate, formatter, TRL/PEFT trainer) · `evaluation/` (metrics, intent + RAG eval) · `api/`.
`configs/` training YAMLs · `data/benchmarks/templates/` per-language benchmark templates · `docs/ANNOTATION_GUIDELINES.md`.

## Integration status
- PostgreSQL-backed passage retrieval, Arena chat calls, multilingual embeddings, local persistent Qdrant, and cross-encoder reranking have been exercised locally.
- XLM-RoBERTa LoRA intent training ran on the bundled synthetic labels, but measured macro-F1 was 0.048 on its tiny synthetic test split. Treat it as an experiment, not a useful classifier.
- Gemini is implemented but not configured locally. A key previously shared in chat should be rotated before use; keep the replacement only in ignored local environment files.
- Legal corpus provenance and accuracy remain unverified; synthetic metrics do not establish legal performance. The backend has no authentication and is intended for local development.

## Known limitations
The source corpus provenance and legal accuracy are not independently verified. Language detection is heuristic. The synthetic XLM-R intent experiment measured macro-F1 0.048. Gemini requires a rotated, valid local key and has not been live-tested. FastAPI is unauthenticated and intended for localhost only.

## Project reports

- [Project audit](docs/PROJECT_AUDIT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Prototype API contract](docs/API_CONTRACT.md)
- [Corpus report](docs/DATA_CORPUS_REPORT.md)
- [Dataset card](docs/DATASET_CARD.md) and [annotation guide](docs/ANNOTATION_GUIDE.md)
- [Training guide](docs/TRAINING_GUIDE.md) and [experiments](docs/EXPERIMENTS.md)
- [Final technical report](docs/FINAL_TECHNICAL_REPORT.md)
- [Demo guide](docs/DEMO_GUIDE.md)
- [Presentation brief](docs/PRESENTATION_BRIEF.md)
- [Remaining tasks](docs/REMAINING_TASKS.md)

## Current validation

See [local development](docs/DEVELOPMENT.md) for the latest verified commands and limitations. The API contract currently in use is [documented here](docs/API_CONTRACT.md).
Integration checks and measured limitations are recorded in [the integration evaluation](docs/INTEGRATION_EVALUATION.md).
