# Remaining tasks

Prioritized from the current repository evidence, 2026-12-26.

## P0 — before academic claims

- [ ] Verify each of the 21 raw PDFs' official source, issuer, document identifier, date, language, amendments and redistribution terms. Record provenance without guessing from filenames.
- [x] Restore a working project-local Python runtime and run the suite: `.venv\Scripts\python.exe -m pytest tests -q` — 82 passed, 36 warnings (2026-12-26).
- [ ] Extract all 21 PDFs; report successes, empty/scanned failures, page counts, article counts, language and duplicate hashes. Manually inspect Arabic and French pages.
- [ ] Keep unverified PDFs outside any public answer index until source review. Add provenance and approval gating before exposing them.
- [ ] Build a human-reviewed labelled set; keep synthetic examples separate and document annotators, agreement, family groups and licensing.
- [ ] Run the TF-IDF baseline on reviewed data and one pretrained multilingual Transformer fine-tuning experiment on the same frozen split. Add error analysis.

## P1 — quality and product validation

- [ ] Run full fine-tuning versus LoRA with identical data and settings; include resource usage and per-class metrics.
- [ ] Build about 50–100 reviewed Arabic/French retrieval questions with answerable, unanswerable, cross-language and multi-passage cases.
- [ ] Evaluate BM25, dense and hybrid retrieval and legal-aware versus fixed chunks on the same held-out set.
- [ ] Validate original-source citations, unsupported claims and abstention with independent reviewers.
- [ ] Run API tests and frontend integration; verify RTL, loading, error, abstention and source display.
- [ ] Run `npm install`, `npm run typecheck`, `npm run lint` and `npm run build` from `frontend/`, then smoke-test against PostgreSQL. Node.js/npm were not available in this environment.
- [ ] Run a live Gemini smoke test only when a valid credential and network are available; record exact provider/model and failures.

## P2 — blueprint / deployment gaps

- [ ] Decide whether the prototype remains the delivery target or is migrated to the separate `contracts/openapi.yaml` blueprint.
- [ ] If production is intended, implement authentication, authorization, session persistence, approved-document workflow, versioned provenance, safe storage, rate limits and audit logging before public use.
- [ ] Add OCR only if inventory confirms scanned documents and review OCR quality for Arabic and French.
- [ ] Start the Qdrant service (`docker compose up -d qdrant`) and validate live indexing, persistence and restart behavior. The unit test covers the HTTP adapter with a mock only.
- [ ] Record embedding model revision and dimension; persist/rebuild the vector index.
- [ ] Reconcile README, status report and actual corpus state after each verified run.

## Current blockers

- Python is available in `.venv` (Python 3.14.4); the full test suite passed on 2026-12-26. System `python`/`py` launchers remain inaccessible, so use the project-local executable.
- Docker is not available in this environment, so the Qdrant service was not started and live integration was not exercised.
- Previous project records indicate Hugging Face network/model access is blocked; pretrained full/LoRA and real dense retrieval remain pending.
- No live Gemini credential/network validation is evidenced.
- Provenance and human annotation require review work not present in repository evidence.
