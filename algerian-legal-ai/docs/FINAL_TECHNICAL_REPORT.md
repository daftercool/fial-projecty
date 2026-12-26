# SAHLA: multilingual legal information retrieval assistant

## 1. Executive summary

SAHLA is a research prototype for multilingual legal information access over Algerian legal documents. It combines text extraction, article-aware chunking, lexical and optional dense retrieval, an extractive answer path, citations, an evidence threshold and optional Gemini generation. A FastAPI service and browser demo are present. This audit found 22 unverified raw PDFs, but no extracted chunks from those files. Consequently, the current evidence does not show a working legal corpus or legally grounded performance. Existing metrics and starter data are synthetic.

## 2. Problem statement and research questions

The project addresses the difficulty of finding and understanding legal information across Arabic and French. Research questions include whether intent classifiers can route requests, whether chunking/retrieval return relevant passages across languages, how fine-tuning strategies compare, and whether evidence-aware generation can cite sources and abstain. The current artifacts answer only limited pipeline questions on synthetic fixtures.

## 3. Objectives, scope and limitations

The intended system accepts Arabic and French questions, retrieves passages, presents traceable sources and abstains when evidence is insufficient. Additional varieties appear in synthetic intent data but are not established as evaluated product support. The current prototype is stateless, has no access-control layer or approval workflow, and must not be presented as definitive legal advice.

## 4. Architecture

The system is a modular Python package with FastAPI and a static React/HTM client. BM25 and extractive generation provide the offline path. Sentence-transformer embeddings, Qdrant, reranking, local generation and Gemini are optional. See `docs/ARCHITECTURE.md` for ingestion, RAG and training Mermaid diagrams. PostgreSQL and the richer API described by `contracts/openapi.yaml` belong to a separate, unimplemented target blueprint.

### Overall architecture

```mermaid
flowchart LR
  D[Legal source files] --> X[Extraction and article parsing]
  X --> C[Legal-aware or fixed chunks]
  C --> B[BM25; optional dense/Qdrant]
  U[Arabic/French question] --> API[FastAPI]
  API --> R[Retrieval and evidence threshold]
  B --> R
  R --> G[Extractive default; optional Gemini]
  G --> V[Retrieved chunk citations]
  V --> UI[React demo]
```

### Document ingestion

```mermaid
flowchart TD
  A[PDF/DOCX/TXT] --> B[Extract text and page count]
  B --> C{Readable text?}
  C -- no --> E[Report failure; OCR unavailable]
  C -- yes --> F[Clean and detect language]
  F --> H[Parse articles]
  H --> I[Create chunks with IDs and offsets]
  I --> J[Build retrieval index]
  I --> K[Persist chunk JSONL]
```

### RAG question answering

```mermaid
flowchart LR
  Q[Question] --> N[Language detection]
  N --> R[BM25/dense/hybrid retrieval]
  R --> S{Evidence threshold}
  S -- low --> A[Abstain]
  S -- adequate --> G[Generate from retrieved context]
  G --> C[Map citations to retrieved chunks]
  C --> O[Answer and sources]
```

### NLP training

```mermaid
flowchart LR
  D[Synthetic labelled intent examples] --> V[Validate and group split]
  V --> A[TF-IDF + Logistic Regression]
  V --> B[Multilingual encoder full fine-tune]
  V --> C[Same encoder with LoRA]
  A --> M[Metrics and error analysis]
  B --> M
  C --> M
```

## 5. Technology choices

Core dependencies include FastAPI, Pydantic, scikit-learn, NumPy, PyMuPDF, python-docx and rank-bm25. Optional dependencies include PyTorch, Transformers, sentence-transformers, Qdrant client, Google GenAI, PEFT, TRL and MLflow. BM25 and extractive answers keep the baseline usable without a model download or hosted LLM. The configured embedding candidate is `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`; it has not been validated here. Gemini is optional and not a legal authority.

## 6. Legal corpus, extraction and preprocessing

The raw folder contains 21 PDFs (11 `A`-prefixed and 10 `F`-prefixed). Their filenames suggest language counterparts, but authenticity, publication metadata, source URLs, actual languages and pairing remain unverified. The processed folder has no extracted records. PyMuPDF extracts PDF text; empty/scanned documents produce an error because OCR is absent. French/Arabic article parsing and language normalization exist in code, but preservation quality has not been measured on these files. See `docs/DATA_CORPUS_REPORT.md`.

## 7. Chunking, embeddings and retrieval

Two chunking strategies are implemented: legal-aware/article-aware and fixed-size. Chunks retain document IDs, article numbers and character offsets; page spans and verified authority/source metadata are not consistently carried into citations. BM25 is measured only on a synthetic corpus. Dense, hybrid and Qdrant code exists but the real multilingual encoder path is pending. Re-indexing with another vector store requires migration/rebuild; changing embedding models normally requires recomputing all document vectors.

## 8. Gemini and answer generation

The default generator selects source sentences and emits citation markers. Gemini integration and prompt handling exist, and project tests reportedly mock provider calls. No live Gemini call is established. A mocked success is not a provider smoke test. Citation links map to retrieved chunk IDs in the prototype, but this alone does not validate that legal claims are correct or complete.

## 9. NLP classification and annotation

The implemented task is six-way request intent classification, not legal-domain classification. Existing examples are synthetic. The documented starter comprises 195 examples in five varieties and 39 request families, with group-aware splits; there are also 24 code-switch examples. No human-reviewed legal dataset, annotator agreement result or validated domain taxonomy is established. See `docs/DATASET_CARD.md` and `docs/ANNOTATION_GUIDE.md`.

## 10. Baseline and fine-tuning methodology

Experiment A is TF-IDF plus Logistic Regression. Experiments B and C are intended to compare full fine-tuning and LoRA using the same multilingual encoder split; scripts exist. The SFT LoRA/QLoRA configs are separate generative training paths. Only the TF-IDF baseline has a reported synthetic evaluation. The project status notes a tiny random-model LoRA compatibility smoke run; that is not a pretrained quality experiment.

## 11. Results

### Classification

Synthetic test `n=30`: TF-IDF accuracy 0.367 and macro-F1 0.343. Darja test accuracy is 0.167; other language values and per-class results are in `reports/tfidf_test_metrics.json`. The group split withholds request families, including translations, so lexical transfer is difficult by construction. This is not evidence about user performance.

### Retrieval

BM25 on 16 synthetic questions over fictional documents: Recall@3 0.889, MRR 0.889, citation precision 0.421 for legal-aware chunks. Fixed chunks have the same Recall@3/MRR and citation precision 0.500. Seven synthetic queries are unanswerable; abstention recall is 0.571 and unsupported-answer rate 0.429. The threshold and tiny benchmark limit these values. Dense/hybrid, reviewed bilingual retrieval and real-law results are **Not yet measured**.

### Multilingual, grounding and hallucination

Existing synthetic language breakdown is too small to establish robustness. Groundedness proxy is not a human faithfulness judgment; true faithfulness is null/pending. Legal citation correctness and support on verified law are **Not yet measured**. The synthetic abstention study shows a false-answer risk and must not be generalized to the real corpus.

## 12. Error analysis

The stored TF-IDF analysis reports confusions among legal questions, procedures, complaints and social/out-of-scope requests. Sparse cross-language lexical features and the small family-held-out set contribute to errors. RAG misses include English questions against Arabic/French-only fixture text. Inspect `reports/error_analysis_tfidf_test.md`, `reports/hallucination_study.md` and the machine-readable reports before presentation.

## 13. Application and API

The FastAPI prototype provides health, report, language detection, intent classification, RAG query, chat, upload and process routes. The React demo is served at `/demo`. Upload/process currently has no authentication or approval state. There are no document list/detail routes or persisted chat sessions in the prototype. It does not conform to the separate target contract; see `docs/API_CONTRACT.md` and `docs/blueprint/ALIGNMENT.md`.

## 14. Testing

Test files cover training smoke behavior, safety, data, RAG metrics, Gemini mocks and encoder fine-tuning. The current audit attempted `python -m pytest tests -q`, but the Windows app-alias `python.exe` was inaccessible before pytest started; `py.exe` was also inaccessible. Thus current result is **not run**. `IMPLEMENTATION_STATUS.md` contains a historical claim of 82 passing tests, which was not independently reproduced. No current API or browser checks were run.

## 15. Privacy, ethics and limitations

The prototype has a regex-based PII warning and safety filter; these are limited. It lacks authentication and rate limits. Do not upload sensitive user data or send it to external providers. Verify legal-document provenance, publication status, amendments and licensing. Clearly state that answers are legal information, not legal advice. Review applicable privacy obligations with qualified counsel before deployment.

## 16. Future work and conclusion

First verify provenance and extract the 21 PDFs, inspect Arabic/French text, and build reviewed retrieval gold data. Then restore the Python environment and rerun tests. Only after reviewed data exists should the team run matched full/LoRA comparisons, real dense retrieval, provider smoke tests and human grounding review. SAHLA has a useful experimental scaffold and demo; it does not yet meet the minimum academic acceptance criterion of a real labelled dataset plus a pretrained fine-tuned Transformer evaluated on a valid split.
