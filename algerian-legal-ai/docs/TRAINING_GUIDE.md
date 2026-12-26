# Training guide

## Current task and data

The implemented classifier task is six-way intent classification, not legal-domain prediction. Existing starter data are synthetic. The current TF-IDF artifact and metrics are synthetic pipeline evidence only. Do not train a scientific model on pending or empty real annotations and then describe it as legally validated.

## Environment

Use Python 3.10 or newer and install core dependencies with `pip install -r requirements.txt`. Transformer and PEFT dependencies are optional; use `pip install -r requirements-optional.txt` only in an environment where the required disk, model access and hardware are available. The current session could not launch Python or `py`; therefore commands below were not executed in this audit.

## Reproducible order

1. Validate JSONL and labels; check duplicates and family grouping.
2. Generate fixed seed-42 group-aware train/validation/test splits; freeze the split before comparison.
3. Run TF-IDF + Logistic Regression with `python scripts/train_baseline.py --model tfidf`.
4. Run encoder full fine-tuning and LoRA comparison using the same dataset and split: `python scripts/compare_finetuning.py --model xlm-roberta-base` (requires Hugging Face access and substantial resources). Record exact checkpoint revision.
5. Save tokenizer, label map, config, metrics, confusion matrix, training duration and resource readings with each run. Keep smoke tests separate from scientific runs.
6. Evaluate per class and language and inspect errors in `reports/`.

The code also has `src/legalai/training/train_sft.py` with LoRA, QLoRA and full-SFT configuration files. This generative SFT path is distinct from the intent-classifier requirement. Do not treat its tiny random-model compatibility smoke test as a pretrained model result.

## Resource and model access status

The project status records a CPU-only environment with about 2 cores and 7.8 GB RAM and blocked access to Hugging Face and Gemini. The fine-tuning comparison JSON records a pending model-load error for `distilbert-base-multilingual-cased`. Full Transformer fine-tuning, LoRA with pretrained weights, QLoRA and quality claims remain pending. Current hardware status was not independently measured in this session because Python could not start.

## Reported metric requirements

For A/B/C, report accuracy, macro-F1, per-class precision/recall/F1, confusion matrix, duration, trainable parameters, peak GPU memory where measurable, hardware, seed and split. Use the same checkpoint family and comparable settings for full vs LoRA. Include class imbalance and error analysis. Never fabricate values; write **Not yet measured** when blocked.
