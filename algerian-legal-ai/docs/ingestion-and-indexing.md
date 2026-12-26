# Document Ingestion and Indexing

## Trust boundary

The ingestion pipeline accepts candidate documents, not automatically trusted legal authority. An authorized reviewer must verify source, authenticity, date, authority and document integrity before approval.

## Pipeline stages

1. Upload: admin-only; validate size, MIME signature, extension and checksum.
2. Quarantine: store original file under a generated storage key; never trust user filename as a path.
3. Extract: PyMuPDF text extraction; Tesseract OCR fallback for scanned pages.
4. Normalize: preserve Arabic text, diacritics where useful, French accents, article numbering and page mapping. Avoid destructive normalization.
5. Review: show extracted preview and provenance metadata to an admin.
6. Approve: record reviewer, timestamp and review note.
7. Chunk: prefer title/section/article boundaries; token-size fallback only when necessary.
8. Embed: use selected multilingual embedding model; store model/version metadata.
9. Index: write approved chunks to Qdrant and lexical index.
10. Verify: sample retrieval and ensure all vector IDs map to canonical PostgreSQL chunks.
11. Activate: set document version as active only after successful indexing.

## Required provenance per chunk

`document_id`, `document_version`, `chunk_id`, `document_title`, `authority`, `document_identifier`, `document_date`, `article`, `section_title`, `page_start`, `page_end`, `language`, `source_url`, `file_sha256`, `content_sha256`, `approval_status`.

## Retrieval filters

Always filter by:
- approved document status;
- active/current document version;
- supported visibility/access scope;
- optional language/domain filters.

Never use a candidate, rejected, failed or superseded document as legal evidence.

## Chunking guidance

- Keep article headings with their body.
- Do not combine unrelated articles merely to hit a token target.
- Preserve references such as “Article 12” and references to other articles.
- Store original page mapping for citation display.
- Keep overlap modest and avoid duplicating article identifiers.
- Evaluate chunk size/overlap empirically using Recall@k, MRR/nDCG and citation precision.

## Re-indexing

Re-indexing is idempotent. Use stable chunk identifiers and versioned vector payloads. Do not remove the currently active index until the replacement version has passed validation.
