# Algerian Legal AI (research prototype)

Multilingual (Arabic / Darja / Arabizi / French / English) legal **information** assistant: NLP baselines, a modular
RAG pipeline with citations and abstention, an optional Gemini teacher module, LoRA/QLoRA training preparation,
an evaluation framework and a FastAPI service. **Not legal advice.**

> **Data status (audited 2026-12-26):** `data/raw/` contains 21 PDFs (11 `A`-prefixed and 10 `F`-prefixed),
> but their provenance and contents have not been verified and none are extracted into `data/processed/`.
> Do not treat them as approved legal evidence. The bundled intent examples and RAG fixtures are synthetic;
> their metrics validate pipeline behavior only, not legal performance. See `docs/DATA_CORPUS_REPORT.md`,
> `docs/PROJECT_AUDIT.md`, and `docs/EXPERIMENTS.md`.

## Blueprint (target backend)
The contract-first production blueprint lives in `contracts/openapi.yaml`, `docs/{backend-architecture,data-model,ingestion-and-indexing,security-and-privacy,team-work-plan}.md`, `docs/blueprint/BLUEPRINT_README.md` and `docker-compose.yml` (PostgreSQL + Qdrant). **The current code is the research prototype and does not yet implement that contract**: see `docs/blueprint/ALIGNMENT.md` for the gap list and integration path.

## Install
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt                 # core: CPU only, enough for tests/baseline/BM25-RAG/API
pip install -r requirements-optional.txt        # dense embeddings, Qdrant, Gemini, PEFT/TRL/MLflow (torch is large)
cp .env.example .env                            # add GEMINI_API_KEY etc. if you have them
docker compose up -d qdrant                     # optional persistent Qdrant service on localhost:8001
```
Tested versions: `docs/TESTED_VERSIONS.txt` (Python 3.13).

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
| API | `uvicorn legalai.api.app:app_factory --factory --port 8000` (docs at `/docs`) | core |
| MLflow UI | `mlflow ui --backend-store-uri sqlite:///mlflow.db` | mlflow |

## Demo web app (React)
`uvicorn legalai.api.app:app_factory --factory --port 8000`, then open <http://localhost:8000/> (redirects to `/demo/`).
No Node or build step: React 18 and htm are vendored in `web/vendor/`. Click **Load synthetic demo documents**, then ask
questions (try French, Arabic, or an off-topic one to see abstention). Shows citations, language, intent, evidence score, RAG/Gemini toggles.
The **Experiments** tab shows every result as MEASURED or PENDING (from `/reports`), including full-vs-LoRA, retrieval, hallucination sweep, per-language and code-switching accuracy, fairness and safety. The assistant tab has a retrieval-method selector, safety refusals, PII warnings on upload and code-switched example questions.
Source: `web/index.html`, `web/app.js`, `web/styles.css`.

## Integrated Next.js interface

The new interface is integrated under `frontend/`. It is a separate Next.js full-stack app with its own UI, API routes, curated JSON corpus and PostgreSQL persistence. Run PostgreSQL with `docker compose up -d postgres`, copy `frontend/.env.local.example` to `frontend/.env.local`, then from `frontend/` run `npm install` and `npm run dev`. Open <http://localhost:3000/>. The FastAPI research API remains available on port 8000; the Next.js app currently uses its own `/api/*` routes rather than calling FastAPI. Node.js/npm are required and were not available in the current environment, so installation/build has not been verified here.

## API
`GET /health` · `POST /chat` · `POST /rag/query` · `POST /documents/upload` · `POST /documents/process` ·
`POST /nlp/detect-language` · `POST /nlp/classify-intent`. RAG and Gemini are independent switches
(`ENABLE_RAG`, `ENABLE_GEMINI`, per-request `use_rag` / `use_gemini`). Gemini failure falls back to extractive answers.
Typical flow: upload → `/documents/process` (`is_synthetic` flag!) → `/rag/query`.

## Layout
`src/legalai/` — `nlp/` (normalization, language ID, classifiers) · `data/` (extraction, article parsing, JSONL, splits) ·
`rag/` (chunking, BM25/dense/hybrid, Qdrant, pipeline) · `gemini/` (service, privacy guard, generator) ·
`training/` (hardware gate, formatter, TRL/PEFT trainer) · `evaluation/` (metrics, intent + RAG eval) · `api/`.
`configs/` training YAMLs · `data/benchmarks/templates/` per-language benchmark templates · `docs/ANNOTATION_GUIDELINES.md`.

## What works where
- **No external services:** everything except the items below (BM25 RAG, extractive answers, abstention, TF-IDF, API, tests).
- **Needs HuggingFace access (blocked in the dev sandbox):** embedding baseline, dense/hybrid retrieval with real encoders, reranker, base-LLM generation.
- **Needs Gemini credentials + network:** teacher data, LLM-judge faithfulness, Gemini answer generation.
- **Needs a GPU:** meaningful LoRA, all QLoRA (bitsandbytes), full fine-tuning. `train_sft.py` refuses infeasible requests.

## Known limitations
See `IMPLEMENTATION_STATUS.md` and `docs/REMAINING_TASKS.md` (no OCR; heuristic language ID; no extracted/verified legal corpus; no live Gemini result; pretrained Transformer comparison pending; prototype API has no authentication or approval gate).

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

## Current validation boundary

The current workspace could not launch the Windows `python.exe` or `py.exe` executable, so tests and PDF extraction were not run during this audit. `IMPLEMENTATION_STATUS.md` records an earlier run; that historical result is not a current verification. The app is a research prototype and does not implement the separate production blueprint in `contracts/openapi.yaml`.
