# Legal document corpus report

Inventory date: 2026-12-26.

## Inventory

`data/raw/` contains 21 PDF files (excluding `.gitkeep`): 11 filenames begin with `A` and 10 with `F`. The naming pattern suggests Arabic/French counterparts, but pairing and equivalence have not been checked. File sizes are approximately 0.2–0.75 MB. No `.docx`, `.txt` or `.md` source documents were found in that directory. `data/processed/` contains only `.gitkeep`; no extracted corpus or chunk JSONL is present. No labelled legal QA or retrieval set exists; current benchmarks are under `data/benchmarks` and are explicitly synthetic.

The README currently says that no real Algerian legislation ships. That statement cannot be maintained as a file-inventory statement because PDFs do ship. However, the filenames and file presence alone do not establish that these are official, authentic, complete or legally usable documents. Until provenance review and extraction, classify them as **unverified source PDFs**, and do not use them as evidence for an answer or academic performance claim.

| Measure | Observed value | Qualification |
|---|---:|---|
| Raw PDFs present | 21 | File inventory only |
| `A`-prefixed PDFs | 11 | Not independently language-verified |
| `F`-prefixed PDFs | 10 | Not independently language-verified |
| Extracted successfully | Not yet measured | Python/runtime unavailable in this session |
| Empty or failed extraction | Not yet measured | Must be reported per file after extraction |
| Scanned versus text PDFs | Not yet measured | Inspect page text and visual pages |
| Articles detected / preserved | Not yet measured | Validate article parser against source pages |
| Duplicate content | Not yet measured | Compare SHA-256 and normalized-text hashes |
| Official source URLs / authority / publication dates | Not yet verified | Do not infer metadata from filenames |
| Existing processed chunks | 0 observed | `data/processed` has only `.gitkeep` |

## Extraction and processing implementation

`src/legalai/data/extraction.py` uses PyMuPDF for page text, `python-docx` for DOCX, and UTF-8 for text files. It cleans extracted text, detects language heuristically, parses French `Article`/`Art.` and Arabic article headers, stores a file SHA-256 and page count, and raises an explicit extraction error when text is empty. OCR is not implemented. Original bytes remain in `data/raw`; extracted document text is held in the `ExtractedDocument` object and the current chunk persistence path writes JSONL.

Text normalization is intentionally lossy in places: inspect `clean_text` and Arabic normalization before relying on exact quotations. The current metadata model has title, path, type, language, jurisdiction, optional publication date/journal reference, checksum and page count. It does not provide verified URL, official authority or page spans on each chunk. These gaps limit citation precision.

## Required next run

After Python is available, run the corpus through the existing pipeline, preferably to a review output and with no unverified document marked as approved legal evidence. Capture per-file: SHA-256, page count, extracted character count, language estimate, article count, empty-page count, extraction error, OCR-needed flag and provenance review status. Compare a sample of Arabic and French pages visually. Verify source URLs and metadata from official sources before indexing.

Do not mark these PDFs `is_synthetic: false` as proof of authenticity. That field only controls prototype behavior; it is not an approval or provenance check. The present API process endpoint defaults to non-synthetic processing and lacks the target blueprint's review/approval gate, so it should not be used to make unverified PDFs retrievable in a public demo.
