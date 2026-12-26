# Presentation brief

Use a 20-minute presentation followed by a live demo and 10-minute Q&A. Be explicit that the available numerical results use synthetic data and that the raw PDFs have not yet been verified or processed.

## Proposed 15-slide sequence (about 20 minutes)

| # / time | Slide and main message | Key points and visual | Evidence / speaker note |
|---|---|---|---|
| 1 / 0:45 | Legal information access is multilingual | Algeria, Arabic/French, source traceability | Frame this as the problem, not a measured user study. |
| 2 / 1:00 | SAHLA aims to answer from documents | Question → evidence → answer/citation | State legal information, not legal advice. |
| 3 / 1:00 | Scope and research questions | Scope graphic: classification, retrieval, grounding | Distinguish current prototype from target architecture. |
| 4 / 1:15 | Data status matters | Inventory card: 22 unverified raw PDFs; no processed chunks; synthetic fixtures | Do not call raw files validated legislation. |
| 5 / 1:20 | Extraction preserves provenance | Ingestion diagram | PyMuPDF and article parser exist; OCR and extraction quality pending. |
| 6 / 1:30 | Retrieval is modular | BM25; optional dense/hybrid/Qdrant | Only BM25 fixture results measured. |
| 7 / 1:20 | Classification baseline establishes a comparison | TF-IDF pipeline | 0.367 accuracy / 0.343 macro-F1 on synthetic n=30. Explain limits. |
| 8 / 1:20 | Transformer and LoRA are prepared, not validated | Full vs LoRA diagram | Pretrained run pending due model access; do not show invented bars. |
| 9 / 1:30 | RAG returns passages and can abstain | RAG flow with citation IDs | Explain threshold false-answer limitations from tiny synthetic benchmark. |
| 10 / 1:20 | Retrieval results are pipeline evidence | Table: Recall@3, MRR, citation precision | Synthetic 16-query fixture only; legal/fixed chunks same recall. |
| 11 / 1:00 | Multilingual robustness remains open | Arabic/French cross-language matrix | No adequate reviewed cross-language gold set yet. |
| 12 / 1:15 | Citation is not proof of correctness | Claim → source review rubric | Human legal support review and faithfulness are pending. |
| 13 / 2:00 | Live demo shows current behavior | Demo sequence: fixture, cited answer, abstention | Use synthetic documents only. |
| 14 / 1:15 | Limitations guide the next phase | Blocker board: provenance, Python/test runtime, model access, review | Distinguish project code from deployed security controls. |
| 15 / 0:50 | Next work turns the scaffold into evidence | Prioritized milestones | Close with real corpus review and valid experiments. |

## Short explanations

- **30-second pitch:** SAHLA is a research prototype for asking legal-information questions in Arabic and French and retrieving source passages with citations. It combines NLP, document-aware retrieval and an abstention path. Today, the measured results use synthetic examples, while the raw legal PDFs still need provenance and extraction review.
- **Two-minute introduction:** Legal texts are hard to search across language and terminology. SAHLA provides a modular pipeline: extract documents, split them around articles, retrieve likely passages, answer from those passages and expose citations or abstain. A FastAPI backend and web demo make the pipeline inspectable. We compare a TF-IDF baseline with planned multilingual Transformer strategies and evaluate retrieval separately. The present results validate code paths on synthetic fixtures; they do not establish real legal accuracy. Our next step is verification and annotation of the corpus, then matched model experiments and human grounding review.
- **Embeddings:** An embedding maps text to a numeric vector so passages with similar meaning can be ranked near a question. It must be evaluated for Arabic/French and the chosen model must be consistent between documents and queries.
- **RAG:** Retrieval-augmented generation finds source passages first and supplies them to the answerer. SAHLA also exposes those passages as citations and can abstain when its evidence score is low.
- **LoRA:** Low-rank adaptation trains a small set of added parameters while keeping most of a pretrained model fixed. It can reduce trainable parameter count, but quality and resource savings still need a controlled experiment.
- **Why Gemini:** It is an optional hosted generation/teacher integration already present in the prototype. It is not the source of legal truth; calls require credentials, network, privacy review and a live test.
- **Why BM25/Qdrant:** BM25 is a simple offline lexical baseline with no model download. Qdrant is an optional vector-index adapter for dense retrieval; it is not the canonical legal record in the target design.
- **Why a classifier:** Intent classification can support routing and comparisons. It should not hard-filter retrieval because a wrong class could hide relevant evidence. The current classifier labels intent, not legal domain.

## Likely examiner questions

1. **Are the PDFs verified official Algerian legislation?** Not yet. There are 22 raw PDFs, but source, authenticity and extraction have not been reviewed.
2. **What do the reported scores prove?** Only that the pipeline can be evaluated on small synthetic fixtures; they are not real-world performance claims.
3. **Why use RAG?** It makes source passages available to the answer process and supports traceability; it does not guarantee correctness.
4. **How do you handle missing evidence?** The prototype uses a retrieval coverage threshold and returns an abstention response; the synthetic study shows the threshold still needs better calibration.
5. **Does citation presence prove the answer?** No. Each claim must be checked against the cited source, and citation correctness needs human review.
6. **Why is there no Transformer result?** A pretrained checkpoint could not be fetched in the recorded environment. The comparison script exists, but the experiment is pending.
7. **What is the dataset?** Current intent and retrieval examples are synthetic. A human-reviewed legal dataset has not yet been established.
8. **Does the API match the OpenAPI file?** No. The FastAPI prototype uses different routes; the OpenAPI document is a separate target blueprint.
9. **Is Gemini working?** Mocked adapter behavior is tested historically; no live provider call is established.
10. **What is the most important next step?** Verify provenance and extract the PDFs, then build a reviewed bilingual benchmark before claiming legal or multilingual quality.
