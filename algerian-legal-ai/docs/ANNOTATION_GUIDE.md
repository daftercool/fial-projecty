# Annotation guide: legal assistant intent and retrieval evaluation

The existing `docs/ANNOTATION_GUIDELINES.md` is the legacy intent guide; this document adds a review workflow for the intended real dataset. The shipped starter examples are synthetic and must remain labelled as synthetic.

## Intent labels

| Label | Apply when |
|---|---|
| `legal_question` | User asks what a legal rule, right, obligation, validity rule or penalty means. |
| `document_request` | User primarily asks for a form, template, draft or document. |
| `procedure_info` | User asks how, where, when, or which documents are required for a procedure. |
| `complaint` | User reports a grievance and asks to contest, report, appeal or take action. |
| `small_talk` | Greeting, thanks, farewell or question about the assistant. |
| `out_of_scope` | Not legal or administrative and not social. |

Annotate the primary request. For mixed requests, add a note and choose the label that should be answered first. Do not infer a law domain from the user's language. Add domain labels only after selecting a taxonomy supported by verified corpus coverage.

## Inclusion and exclusion

Include clear, non-identifying questions in Arabic or French first. Include a source document ID only where a verified source actually supports the question. Exclude personal data, identifiable case details, questions whose reference cannot be checked, and synthetic rows from the human-reviewed set. Mark dialect, code-switching and uncertain language explicitly; do not force a confident language label.

## Retrieval evaluation fields

Use one JSONL object per question with fields: `question_id`, `question`, `language`, `relevant_document_ids`, `relevant_chunk_ids`, `expected_answer`, `answerable`, `review_status`, `annotator_id` (pseudonymous), and `notes`. The requested core fields are listed in the academic brief; extra review fields support auditability. Relevant IDs must point to real extracted records. For unanswerable questions, leave gold IDs empty and explain why evidence is insufficient.

## Review procedure

1. A first annotator writes the question and labels it using the rules above.
2. A second annotator independently reviews the label, language, answerability and source/article IDs.
3. Resolve disagreements with an adjudicator; retain original labels and the adjudicated value.
4. Compute Cohen's kappa for categorical labels only after a real double-annotated sample exists. Report sample size and per-label support.
5. Mark records `pending` until source and labels are reviewed. Do not include pending records in final evaluation.
6. Group translations/paraphrases under one question-family ID and keep every family in one split.

## Ambiguous cases

- "Can my employer do this, and write me a complaint?" If the requested artifact is the primary action, label `document_request`; note the grievance.
- A personal story without an explicit question/action: label the likely primary request only if clear; otherwise mark for adjudication.
- A legal question outside verified corpus coverage can still be `legal_question`; RAG answerability is a separate label.
- Mixed Arabic/French: record the matrix language when clear; otherwise use `mixed`.
- Darija and Arabizi are optional varieties. Do not claim support based on synthetic examples alone.

## Privacy and quality

Never record names, IDs, addresses, phone numbers or identifiable case descriptions. Use placeholders if an example is needed. Keep source URLs and legal identifiers factual. A citation is not verified merely because an article number appears in generated text. Review answer support against the original source.
