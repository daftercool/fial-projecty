# XLM-RoBERTa + LoRA intent experiment diagnostic

Read-only audit performed 2026-12-27. No training or dataset changes were made. Evidence comes from the three `data/synthetic/intents_*.jsonl` splits, `src/legalai/training/train_encoder.py`, `models/intent_encoder/result.json`, checkpoint adapter/tokenizer files, and the recorded split-generation code.

## Dataset and split

There are 195 synthetic labeled examples in six intent classes: 135 train, 30 validation, and 30 test. Every row is in one of five language varieties (`ar`, `darja`, `arabizi`, `fr`, `en`). The split counts are exactly six rows per language in validation and test and 27 per language in training.

| Intent | Train | Validation | Test | Total |
|---|---:|---:|---:|---:|
| complaint | 20 | 5 | 5 | 30 |
| document_request | 25 | 5 | 5 | 35 |
| legal_question | 25 | 5 | 5 | 35 |
| out_of_scope | 20 | 5 | 5 | 30 |
| procedure_info | 25 | 5 | 5 | 35 |
| small_talk | 20 | 5 | 5 | 30 |

The source builder creates five language variants per hand-written `doc_group` family. `group_split()` keeps each family together and stratifies family buckets by label. The observed split sizes correspond to 39 families total (27/6/6); no group IDs cross splits. The audit found zero normalized exact duplicates within or across splits and zero same-language cross-split pairs at `SequenceMatcher` similarity >= 0.90. This is a string-based check, not a semantic duplicate review. Translation variants are intentionally related but remain in one split group, so they do not cross the evaluation boundary.

## Preprocessing, tokenizer, and labels

- Training calls `normalize_for_model()` before tokenization. Unicode Arabic text takes the Arabic normalization branch (diacritics/tatweel and selected letter variants); Latin-script French, English, and Arabizi take whitespace/URL/repeated-letter normalization. This does not translate or merge language varieties.
- The saved tokenizer is the XLM-R tokenizer from the base checkpoint. The run used `max_length=96` with truncation enabled. Measured test token lengths were all below 96: Arabic 9–14, Darja 8–14, Arabizi 13–20, French 8–25, English 10–18. Truncation does not explain this test failure.
- Label IDs are assigned from sorted training labels in `finetune_encoder()`. The saved result and inference metadata contain the same six-label order; all six labels occur in all splits. The model is constructed with `num_labels=len(labels)`, so its classification output dimension is six. No label-encoding mismatch was found in the inspected artifacts.
- The saved PEFT adapter targets XLM-R `query` and `value`, rank 8, alpha 16, dropout 0.1, with classifier modules saved. The result records 890,118 trainable of 278,938,380 total parameters (0.319%).

## Training evidence

The saved run used `FacebookAI/xlm-roberta-base`, CPU, seed 42, one epoch, learning rate `3e-4`, and finished in 8.26 seconds. Its sole history entry reports training loss **1.8566** and validation macro-F1 **0.0476**. For six classes, uniform random cross-entropy is approximately `ln(6) = 1.7918`; the reported training loss is higher than that reference. This indicates the recorded single pass did not establish useful class separation.

Validation loss was **not computed or saved** by the training loop: it calculates validation probabilities and macro-F1 only. There is no validation loss value to report. The epoch-selection rule chooses the highest validation macro-F1, but with one epoch there was no meaningful checkpoint selection.

## Test metrics and confusion matrix

Measured test accuracy is **0.1667** and macro-F1 is **0.0476** on 30 examples. The saved confusion matrix shows every test row predicted as `legal_question`:

| Actual \\ Predicted | complaint | document_request | legal_question | out_of_scope | procedure_info | small_talk |
|---|---:|---:|---:|---:|---:|---:|
| complaint | 0 | 0 | 5 | 0 | 0 | 0 |
| document_request | 0 | 0 | 5 | 0 | 0 | 0 |
| legal_question | 0 | 0 | 5 | 0 | 0 | 0 |
| out_of_scope | 0 | 0 | 5 | 0 | 0 | 0 |
| procedure_info | 0 | 0 | 5 | 0 | 0 | 0 |
| small_talk | 0 | 0 | 5 | 0 | 0 | 0 |

| Class | Precision | Recall | F1 | Support |
|---|---:|---:|---:|---:|
| complaint | 0.000 | 0.000 | 0.000 | 5 |
| document_request | 0.000 | 0.000 | 0.000 | 5 |
| legal_question | 0.167 | 1.000 | 0.286 | 5 |
| out_of_scope | 0.000 | 0.000 | 0.000 | 5 |
| procedure_info | 0.000 | 0.000 | 0.000 | 5 |
| small_talk | 0.000 | 0.000 | 0.000 | 5 |

Each language has six test examples and recorded accuracy 0.1667 / macro-F1 0.0476. These per-language samples are too small to support language-quality conclusions, but the identical result across all five groups is consistent with the global majority-output collapse.

## Diagnosis

**Directly evidenced:** the model collapsed to one output class on test; train data has only 20–25 examples per class; each validation/test class has only five examples; training ran for one epoch; training loss remained above the uniform six-class cross-entropy reference; validation loss was not measured. The failure is not explained by observed class imbalance in validation/test, cross-split group leakage, inconsistent label ordering, or truncation of test text.

**Likely contributors, not proven independently:** an extremely small synthetic training set, only one optimization epoch, and high variance from fitting a randomly initialized six-way classification head using only 20–25 examples per class. The recorded loss and all-one-class predictions point to undertraining or optimization collapse. A causal claim about the learning rate or LoRA configuration cannot be established from this single run; there is no multi-epoch curve, validation loss, or controlled comparison.

## Gaps in the experiment record

- `result.json` does not persist batch size, max length, LoRA target-module list, or validation predictions/confusion matrix. `finetune_meta.json` persists the model, mode, labels, and max length; the adapter config independently records the LoRA target modules and parameters.
- There is no saved per-class validation report or validation loss.
- Six test items per language and 30 overall are too few for a stable estimate. The synthetic hand-written examples do not establish performance on real Algerian user requests.
- No retraining was performed as part of this diagnostic.
