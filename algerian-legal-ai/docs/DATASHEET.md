# Datasheet (Gebru et al. format) — status: TEMPLATE, to be completed for the real dataset

## Current bundled data: SYNTHETIC (not a research dataset)
- `data/synthetic/intents_*.jsonl`: 195 hand-written requests (39 families × 5 varieties: Arabic, Darja, Arabizi, French, English), 6 intents. `intents_codeswitch.jsonl`: 24 hand-written code-switched sentences (evaluation only).
- `data/synthetic/corpus/`: two fictional "bike-sharing regulation" documents (FR/AR). Not law.
- `data/benchmarks/*.jsonl`: 16 retrieval queries (4 near-miss unanswerable), 16 safety probes. All synthetic.
- Purpose: exercise and test the pipeline. **Not** suitable for reporting model quality.

## To fill in for the REAL dataset you collect
1. **Motivation** – task (RAG over which collection? which intents?), who funded/created it.
2. **Composition** – number of instances per language variety and intent; source documents (title, issuer, date, URL, licence); whether personal data is present (should be none); known gaps (dialects, topics).
3. **Collection** – how documents were obtained (public official sources? terms of use respected?), how user-style questions were written (by whom, from real anonymised logs or authored?), time frame.
4. **Annotation** – guidelines (`docs/ANNOTATION_GUIDELINES.md`), number of annotators, training, **inter-annotator agreement** (`scripts/compute_agreement.py`, report Cohen's kappa per label set), adjudication.
5. **Preprocessing** – cleaning/normalisation (`legalai.nlp.normalize`), deduplication and leakage checks (`scripts/check_leakage.py`), splits (document/family-level, seed 42).
6. **Uses and non-uses** – legal INFORMATION research; not legal advice; not for automated decisions about people.
7. **Distribution and licence** – choose a licence compatible with every source; list sources.
8. **Maintenance** – owner, version, how errors are reported.
9. **Ethics/risks** – privacy (PII scan on upload), dialect/language performance gaps (`reports/safety_fairness.json`), harmful-request handling (rule-based filter, limited), pretraining contamination of the evaluated models (cannot be verified; state it).
