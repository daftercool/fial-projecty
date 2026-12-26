# SAHLA architecture

## Current research prototype

The implemented system is a Python modular package served by FastAPI. A static React/HTM demo is served from the same application. Core retrieval works without external services using BM25 and an extractive answer generator. Dense retrieval, Qdrant, reranking, local model generation and Gemini are optional integrations. Qdrant runs as an HTTP service with persistent Docker storage on host port 8001; the FastAPI demo remains on port 8000.

The integrated `frontend/` is a separate Next.js full-stack app. It owns the new interface, its `/api/*` routes, local law corpus JSON, Drizzle schema/migrations and PostgreSQL-backed conversation/document data. It runs on port 3000; FastAPI remains on 8000. The Next.js app currently calls its own API routes and does not call the Python API. Both services can use the PostgreSQL container, but the Python prototype itself does not persist its conversations there.

```mermaid
flowchart LR
  PDF[PDF / DOCX / TXT] --> EX[PyMuPDF / python-docx extraction]
  EX --> CL[Cleaning and article parsing]
  CL --> CH[Legal-aware or fixed chunking]
  CH --> JSONL[Processed chunk JSONL]
  CH --> BM[BM25 index]
  CH -. optional .-> EMB[Multilingual sentence encoder]
  EMB -. optional .-> QD[Qdrant / dense index]
  U[Arabic or French question] --> API[FastAPI]
  API --> NLP[Language and intent classification]
  NLP --> RET[BM25 / dense / hybrid retrieval]
  BM --> RET
  QD -. optional .-> RET
  RET --> G[Extractive generator / optional Gemini]
  G --> CV[Citations and evidence threshold]
  CV --> API
  API --> UI[React demo]
```

## Ingestion

```mermaid
flowchart TD
  A[Source file] --> B[Extract text and page count]
  B --> C{Text available?}
  C -- no --> D[Extraction error; OCR unavailable]
  C -- yes --> E[Clean while retaining source file]
  E --> F[Detect language and parse article headers]
  F --> H[Create legal-aware or fixed chunks]
  H --> I[Build BM25; optional embedding/Qdrant]
  H --> J[Persist chunks.jsonl]
  I --> K[Retrieve with source chunk IDs]
```

## Question answering

```mermaid
flowchart LR
  Q[Question] --> L[Heuristic language detection]
  L --> R[Configured retrieval, top-k]
  R --> S[Evidence coverage threshold]
  S -->|insufficient| A[Localized abstention]
  S -->|sufficient| G[Extractive default or optional Gemini]
  G --> C[Retrieved-chunk citations]
  C --> O[Answer, citations, confidence, latency]
```

## NLP experiments

```mermaid
flowchart LR
  D[Synthetic intent JSONL] --> V[Validation and family-group splits]
  V --> T[TF-IDF + Logistic Regression]
  V --> F[Multilingual encoder full fine-tuning]
  V --> P[Same encoder with LoRA]
  T --> M[Accuracy, macro-F1, per-class metrics, confusion matrix]
  F --> M
  P --> M
```

## Storage and boundaries

The prototype has no canonical SQL database. Chunk JSONL is persisted; BM25 is built in memory. Qdrant and dense embeddings are optional. Gemini is an answer/teacher adapter, not a source of legal truth. The frontend calls prototype routes. `contracts/openapi.yaml`, PostgreSQL/Qdrant compose configuration and `docs/blueprint/*` describe a separate target architecture, not the deployed prototype. That target includes auth, sessions, approval/review, versioned canonical PostgreSQL records and Qdrant as a rebuildable index; those are not present in the current app.

Changing vector stores requires index migration or rebuild. Changing the embedding model normally requires re-embedding every document chunk with the new model and rebuilding the index. Record model identifier, revision and dimension with any future index.

## Principal limitations

- Raw PDF provenance and extraction quality remain unverified; there are no processed raw-corpus chunks.
- No OCR, authentication, rate limiting, persisted sessions, admin approval workflow or source-version citations.
- Prototype upload writes files to `data/raw`; do not expose it as a public ingestion service.
- Dense embeddings and live Gemini generation have not been validated against providers in this environment.
- Arabic/French and dialect identification is heuristic; experimental data is synthetic.
