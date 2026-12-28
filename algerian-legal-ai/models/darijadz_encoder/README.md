---
language:
  - arq

license: cc-by-4.0

library_name: transformers

pipeline_tag: fill-mask

tags:
  - encoder
  - modernbert
  - masked-language-modeling
  - algerian-darija
  - arabizi
  - code-switching

datasets:
  - nasrellahkharroubi/DarijaDz

metrics:
  - f1
  - accuracy

widget:
  - text: "واش راك [MASK] لاباس عليك"
  - text: "wach rak [MASK] labas"
---

<img src="darijadz_logo.png" alt="DarijaDZ logo" width="220" align="right">

<h1>DarijaDZ Encoder</h1>

<p><b>DarijaDZ Encoder</b> is a 101M-parameter masked language model for Algerian Darija, trained from scratch on Algerian social media comments and video transcripts. It reads Darija in Arabic script, Arabizi (Darija in Latin letters and digits) and code-switched text, and it is meant to be fine-tuned for classification and other text understanding tasks.</p>

<p>It is part of <b>DarijaDZ</b>, a project that builds an open NLP ecosystem for Algerian Darija: corpora, labeled datasets, tokenizers, embeddings and models. The other resources are listed <a href="#part-of-darijadz">below</a>.</p>

<br clear="right">

---

## Architecture

A bidirectional Transformer encoder in the [ModernBERT](https://huggingface.co/blog/modernbert) layout (`ModernBertForMaskedLM`): 12 layers, hidden size 768, 12 attention heads, rotary position embeddings, GeGLU feed-forward layers and pre-layer normalization.

![Architecture of the DarijaDZ Encoder](encoder_architecture.png)

The architecture is based on Chinchilla-style scaling-law experiments ([Hoffmann et al., 2022](https://proceedings.neurips.cc/paper_files/paper/2022/hash/c1e2faff6f588870935f114ebe04a3e5-Abstract-Conference.html)) that we ran on small Darija language models. Loss was still improving with both data and parameters at the largest sizes tested, so the final size was set by the available data and compute.

---

## How to use

The model loads with the standard `transformers` classes and needs no custom code. ModernBERT support requires `transformers` 4.48 or later.

```bash
pip install -U transformers torch
```

### Fill in a masked word

```python
from transformers import pipeline

fill_mask = pipeline("fill-mask", model="nasrellahkharroubi/DarijaDZ_Encoder")

print(fill_mask("واش راك [MASK] لاباس عليك"))
print(fill_mask("wach rak [MASK] labas"))
```

One `[MASK]` stands for one SentencePiece piece, which can be a whole word or a part of a word.

### Load it for classification

```python
from transformers import AutoModelForSequenceClassification, AutoTokenizer

tokenizer = AutoTokenizer.from_pretrained("nasrellahkharroubi/DarijaDZ_Encoder")
classifier = AutoModelForSequenceClassification.from_pretrained("nasrellahkharroubi/DarijaDZ_Encoder", num_labels=4)   # new head: fine-tune before use

batch = tokenizer(["هاد الفيديو روعة", "ma3jebnich had lvideo"], padding=True, truncation=True, max_length=128, return_tensors="pt")
logits = classifier(**batch).logits
```

The tokenizer is the SentencePiece unigram model the encoder was trained with, converted to the standard `tokenizer.json` format; it gives the same token ids. The original SentencePiece file is included as `unigram_20000.model`.

The model was trained on cleaned text. For best results, apply the main [cleaning rules](#cleaning-and-preprocessing) to your input: remove Arabic diacritics, and replace links with `[URL]` and user mentions with `[MENTION]`.

---

## Intended uses

- Fine-tuning for Algerian Darija text classification, such as sentiment analysis, dialect identification or topic classification
- Fine-tuning for token-level tasks on Algerian social media text
- Extracting features from Darija text, after fine-tuning
- Research on Arabizi, code-switching and non-standard spelling

**Not intended for:**

- Text generation: this is an encoder, not a chat or completion model
- Sentence similarity or retrieval without further training
- Identifying or profiling people, or automated decisions about them
- Other Arabic dialects or formal Arabic, which were not evaluated

---

## Training data

- **Sources:** YouTube and TikTok comments, automatic transcripts of Algerian YouTube videos, and synthetic Arabizi produced by our transliteration model
- **Size:** 92.08M tokens per epoch after selection, in 195,996 windows of 512 tokens
- **Cleaning and deduplication:** rule-based cleaning, at most two copies of any text, then near-duplicate removal with MinHash ([details](#cleaning-and-preprocessing))
- **Personal data:** only the text itself is used, without the usernames, user ids or page addresses stored with it. User mentions in comments and all links are replaced by placeholders. Comments containing a run of nine or more digits (such as a phone number) are dropped. Names, email addresses and phone numbers written with spaces are not specifically removed

### Datasets

| Source | Collected documents | Words | Tokens | Used for training |
|---|---:|---:|---:|---:|
| YouTube and TikTok comments ([DarijaDz](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDz)) | 22,522,176 | 259,220,300 | 387,912,718 | 3,000,000 comments |
| YouTube video transcripts | 893 | 1,462,395 | 2,283,975 | 4,467 pieces |
| Synthetic Arabizi (see [below](#synthetic-arabizi)) | 200,000 | 2,480,010 | 5,904,282 | 197,584 texts |

"Collected" columns are counts before selection; for synthetic Arabizi, they count the generated outputs. Tokens are counted with the model's own tokenizer. Of the 22.5M comments, 16.3M are from YouTube and 6.2M from TikTok. The median comment has 7 words and the median transcript 1,168.

- **Comments** were collected from Algerian YouTube channels with the YouTube Data API and from Algerian TikTok channels.
- **Transcripts** come from automatic speech recognition. Low-confidence segments and segments flagged as Moroccan Darija were removed, and 1,539 Moroccan word forms were replaced by their Algerian equivalents.

The data recipe was chosen with small proxy models trained on candidate mixtures, similar to the data-mix experiments of [Llama 3](https://ai.meta.com/research/publications/the-llama-3-herd-of-models/). The selected recipe keeps the natural proportions of the sources, with two changes: Arabizi and code-switched comments get twice their natural share, and only a quarter of the comments and posts classified as French or English are kept.

### Synthetic Arabizi

Arabizi is much rarer in the corpus than Darija in Arabic script. To balance the two, we used our neural transliteration model, [DarijaDZ_Transliteration_ByT5](https://huggingface.co/nasrellahkharroubi/DarijaDZ_Transliteration_ByT5), a ByT5-small model fine-tuned to rewrite Arabic-script Darija in Arabizi. Its character error rate is 0.117 on its own test set.

We transliterated 200,000 Darija texts of 5 to 40 words: 186,554 comments and 13,446 transcript sentences. The output was sampled (temperature 0.8, top-p 0.95) to reproduce the spelling variety of real Arabizi, and numbers and emoji were copied unchanged. 198,667 outputs (99.3%) passed the automatic checks, and 197,584 remained after the evaluation texts were removed.

### Cleaning and preprocessing

**Cleaning at collection time.** The aim is to remove noise while keeping natural variation in spelling, script and expression.

| Element | Treatment |
|---|---|
| Unicode | NFKC normalization; invisible and direction-control characters removed |
| Arabic diacritics (tachkil) | removed |
| User mentions (comments) | replaced by `[MENTION]` |
| Links | replaced by `[URL]` |
| Video timestamps (comments) | removed |
| Letter elongation (`بزااااف`) | reduced to two letters |
| Emoji | kept; runs of three or more reduced to two |
| Repeated punctuation, words and phrases | reduced |
| Nearly empty texts | dropped |

**Selection for this model**, in order:

1. Held-out sets were set aside: about 100,000 comments and about 10% of the videos. All copies of these texts were excluded from training, and so were the test texts of [DarijaDZ_SA](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ_SA) and DarijaDZ-DialectID.
2. Texts with no real content were dropped: one-word texts, digits or emoji only, spam and subscription requests, one word repeated, and texts made mostly of placeholders.
3. Exact duplicates, compared after normalization, were limited to two copies.
4. Latin-script texts classified as French or English were kept with a probability of 25%.
5. 3,000,000 comments were sampled, with twice the natural share of Arabizi and code-switched text.
6. Near-duplicates were removed with MinHash over the sampled comments: texts of eight or more words with a verified Jaccard similarity of at least 0.7 on word trigrams, keeping one copy.
7. Transcripts were cut at sentence or line boundaries to fit the 512-token windows.

**Tokenization.** The tokenizer applies no normalization of its own and falls back to bytes for unseen characters. On held-out documents it produces 1.54 tokens per word and restores every text exactly.

---

## Training procedure

- **Objective:** masked language modeling on 30% of the tokens, chosen as whole words. Of these, 80% are replaced by `[MASK]`, 10% by a random token and 10% are left unchanged
- **Epochs:** 16
- **Batch size:** 128 windows of 512 tokens. Several short texts share a window, and attention is restricted to the text each token belongs to
- **Learning rate:** peak 4e-4, with 368 warmup steps, a constant phase, then a decay to zero over the last 15% of the steps
- **Optimizer:** AdamW (betas 0.9 and 0.98, epsilon 1e-6, weight decay 0.01), gradient clipping at 1.0
- **Precision:** bf16
- **Hardware and training time:** one 47 GB partition (MIG 3g.47gb) of an NVIDIA H100 NVL; about 19 minutes per epoch

Held-out MLM loss at the end of training (lower is better): 4.189 on comments and 3.942 on transcripts.

---

## Evaluation

**Test data:** two Algerian classification tasks, with splits fixed before pretraining.

| Dataset | Task | Classes | Train / validation / test |
|---|---|---:|---:|
| [DarijaDZ_SA](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ_SA) | sentiment | 4 | 38,097 / 4,677 / 4,706 |
| [DarijaDZ-DialectID](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ-DialectID) | dialect | 6 | 48,124 / 5,996 / 5,877 |

No test text of these datasets appears in the pretraining data, compared after normalization. Training and validation texts may appear in it, without their labels.

### Results

Test scores, mean ± standard deviation over 3 seeds.

| Task | Metric | Score |
|---|---|---:|
| DarijaDZ_SA, sentiment | macro-F1 | 68.42 ± 0.92 |
| DarijaDZ-DialectID | macro-F1 | 94.95 ± 0.06 |

---

## Limitations and biases

- **Domain.** The data is mostly short, informal comments. Long and formal documents were not evaluated.
- **Arabizi.** There is less Arabizi than Arabic-script Darija, and part of it is synthetic. The transliteration model makes mistakes, and some of them are in the training data.
- **Language mix.** The training data also contains Modern Standard Arabic, French and English, so the model is not trained on Darija alone.
- **Regional variation.** The region of the writers is not recorded, so we cannot say which Algerian varieties are well or poorly covered.
- **Transcripts.** They come from automatic speech recognition, were not corrected by hand and contain recognition errors.
- **Topics.** The comments come from a chosen list of channels. The topics, opinions and groups found there do not represent all Algerians.
- **Offensive content.** No toxicity filter was applied. The data contains insults and may contain hateful or stereotyped statements, and the model can reproduce these associations. Check a fine-tuned model for bias before using it on real users.
- **Personal data.** Names and other personal details written inside public comments may remain in the training data.

---

## Part of DarijaDZ

| Resource | Type |
|---|---|
| [DarijaDz](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDz) | corpus of YouTube and TikTok comments |
| [DarijaDz_speech](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDz_speech) | speech dataset with automatic transcripts |
| [DarijaDZ-DialectID](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ-DialectID) | dialect identification dataset |
| [DarijaDZ_SA](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ_SA) | sentiment dataset |
| [DarijaDZ_Transliteration](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ_Transliteration) | Arabic script to Arabizi sentence pairs |
| [DarijaDZ_Instruct](https://huggingface.co/datasets/nasrellahkharroubi/DarijaDZ_Instruct) | instruction-following dataset |
| [DarijaDz_Tokenizers](https://huggingface.co/nasrellahkharroubi/DarijaDz_Tokenizers) | subword tokenizers |
| [DarijaDZ-DialectID-Classifier](https://huggingface.co/nasrellahkharroubi/DarijaDZ-DialectID-Classifier) | dialect classifier |
| [DarijaDZ_Transliteration_ByT5](https://huggingface.co/nasrellahkharroubi/DarijaDZ_Transliteration_ByT5) | transliteration model, with a [demo](https://huggingface.co/spaces/nasrellahkharroubi/darija-arabizi-transliterator) |
| [skipgram_128](https://huggingface.co/nasrellahkharroubi/DarijaDZ_skipgram_128), [cbow_128](https://huggingface.co/nasrellahkharroubi/DarijaDZ_cbow_128), [glove_128](https://huggingface.co/nasrellahkharroubi/DarijaDZ_glove_128), [glove_64](https://huggingface.co/nasrellahkharroubi/DarijaDZ_glove_64) | word embeddings, with a [demo](https://huggingface.co/spaces/nasrellahkharroubi/DarijaDZ_WE) |

---

## License

This model is released under the [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0) license.

## Citation

```bibtex
@misc{darijadz_encoder_2026,
  author = {{DarijaDZ project}},
  title  = {DarijaDZ Encoder: A Masked Language Model for Algerian Darija},
  year   = {2026},
  url    = {https://huggingface.co/nasrellahkharroubi/DarijaDZ_Encoder}
}
```

## Contact

Open a discussion in the Community tab of this repository, or contact the authors:

- nasrellah.kharroubi@ensia.edu.dz
- nour.tliba@ensia.edu.dz

The project is also on its [Hugging Face profile](https://huggingface.co/nasrellahkharroubi).
