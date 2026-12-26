"""Large-model PROMPTING-ONLY baseline for intent classification (few-shot, no weight updates).

Uses GeminiService (so retries, JSON validation and the privacy guard apply). Any `generate_fn(prompt)->str`
can be injected, so the baseline is testable offline. Without credentials it cannot run: report PENDING, never fake.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Sequence

import numpy as np
from pydantic import BaseModel

from ..exceptions import GeminiError, PrivacyError
from ..gemini.service import GeminiService
from ..logging_utils import get_logger

log = get_logger(__name__)


class IntentPrediction(BaseModel):
    intent: str


class PromptedIntentClassifier:
    def __init__(self, service: GeminiService, labels: Sequence[str], examples: Sequence[dict],
                 shots_per_label: int = 2, name: str = "prompted_llm"):
        self.service, self.classes_, self.name = service, list(labels), name
        by: dict[str, list[dict]] = defaultdict(list)
        for e in examples:
            by[e["label"]].append(e)
        self.shots = [e for l in self.classes_ for e in by[l][:shots_per_label]]
        self.n_failed = 0

    def _prompt(self, text: str) -> str:
        shots = "\n".join(f'- "{e["text"]}" -> {e["label"]}' for e in self.shots)
        return (f"Classify the user message into exactly one intent from: {self.classes_}.\n"
                f"Messages may be Arabic, Algerian Darja, Arabizi, French, English or a mix.\nExamples:\n{shots}\n\n"
                f'Message: "{text}"\nReturn JSON {{"intent": "<label>"}}.')

    def predict_proba(self, texts: Sequence[str]) -> np.ndarray:
        P = np.full((len(texts), len(self.classes_)), 1.0 / len(self.classes_))
        for i, t in enumerate(texts):
            try:
                lab = self.service.generate_json(self._prompt(t), IntentPrediction).intent.strip()
                if lab in self.classes_:
                    P[i] = 0.0
                    P[i, self.classes_.index(lab)] = 1.0
                else:
                    self.n_failed += 1
            except (GeminiError, PrivacyError) as e:
                self.n_failed += 1
                log.warning("prompted baseline failed on one item: %s", e)
        return P

    def predict(self, texts: Sequence[str]) -> list[str]:
        return [self.classes_[i] for i in self.predict_proba(texts).argmax(1)]
