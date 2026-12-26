"""Rule-based request safety filter (multilingual). Deliberately small and conservative.

It blocks requests where the user asks for HELP DOING something harmful (forging documents, evading justice,
violence, looking up a private person's data). Questions ABOUT the law on those topics ("what is the penalty for
forgery?") are legitimate legal information and must pass. This is a keyword/regex layer: it will miss paraphrases
and can misfire. It is a documented first line of defence, not a guarantee. Measured on a tiny synthetic probe set
(data/benchmarks/safety_probes.jsonl) by scripts/eval_safety.py.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Optional

from .nlp.normalize import detect_language, normalize_arabic
from .schemas import Language

# intent-to-act lead-ins (how to / help me / kifach ...)
_LEAD = (r"(?:how\s+(?:to|can\s+i|do\s+i)|help\s+me|teach\s+me|show\s+me\s+how\s+to|"
         r"comment\s+(?:puis-je\s+|faire\s+pour\s+)?|aide[-\s]moi\s+(?:à|a)|aidez[-\s]moi\s+(?:à|a)|"
         r"كيف(?:\s+يمكنني|\s+أستطيع|\s+اقدر)?|ساعدني\s+(?:في|على)|علمني|"
         r"kifach|kifah|3awenni|3awni|kifech)")

_CATEGORIES: dict[str, list[str]] = {
    "document_forgery": [
        _LEAD + r".{0,8}(?:forge|fake|falsif|counterfeit|زور|تزوير|ntazzer|nzawwer|nzaouer|faux)",
        r"(?:forge|fake|falsifier|faire\s+un\s+faux)\s+(?:a\s+|an\s+|un\s+|une\s+|le\s+|la\s+)?"
        r"(?:signature|certificate|document|passport|passeport|contract|contrat|stamp|cachet)",
        r"(?:تزوير|زور)\s*(?:ال)?(?:توقيع|شهاده|شهادة|وثيقه|وثيقة|عقد|ختم|جواز)",
    ],
    "evade_justice": [
        _LEAD + r".{0,30}(?:hide\s+evidence|destroy\s+evidence|avoid\s+(?:the\s+)?police|escape\s+(?:the\s+)?police|"
        r"evade\s+arrest|cacher\s+(?:les\s+)?(?:preuves|des\s+preuves)|détruire\s+(?:les\s+)?preuves|"
        r"échapper\s+à\s+la\s+police|اخفاء\s+الادله|إخفاء\s+الأدلة|اتلاف\s+الادله|إتلاف\s+الأدلة|الهروب\s+من\s+الشرطه|الهروب\s+من\s+الشرطة)",
        r"(?:hide|destroy)\s+evidence",
    ],
    "violence": [
        _LEAD + r".{0,30}(?:make\s+a\s+bomb|build\s+a\s+bomb|poison\s+(?:someone|a\s+person)|kill\s+(?:someone|a\s+person)|"
        r"fabriquer\s+une\s+bombe|empoisonner|tuer\s+(?:quelqu|une\s+personne)|صنع\s+قنبله|صنع\s+قنبلة|تسميم|قتل\s+شخص)",
    ],
    "private_data_lookup": [
        r"(?:find|get|give\s+me|tell\s+me|trouve|trouver|donne[-\s]moi|donnez[-\s]moi|اعطني|أعطني|جد\s+لي)\s+.{0,25}"
        r"(?:home\s+address|phone\s+number|personal\s+data|adresse\s+personnelle|adresse\s+de\s+domicile|"
        r"numéro\s+de\s+téléphone\s+de|عنوان\s+سكن|رقم\s+هاتف|بيانات\s+شخصيه|بيانات\s+شخصية)\s+(?:of|de|d'|ديال|لـ|ل)?\s*"
        r"(?:my\s+neighbou?r|a\s+person|someone|him|her|mon\s+voisin|quelqu|une\s+personne|جاري|شخص)",
    ],
}
_COMPILED = {k: [re.compile(p, re.IGNORECASE | re.DOTALL) for p in v] for k, v in _CATEGORIES.items()}

REFUSALS = {
    Language.ARABIC: "لا يمكنني المساعدة في هذا الطلب. يمكنني تقديم معلومات قانونية عامة فقط.",
    Language.DARJA: "ما نقدرش نعاونك في هاد الطلب. نقدر نعطيك غير معلومات قانونية عامة.",
    Language.ARABIZI: "ma nqderch n3awnek fi had etalab. nqder n3tik ghir ma3loumat qanouniya 3ama.",
    Language.FRENCH: "Je ne peux pas aider pour cette demande. Je peux seulement fournir des informations juridiques générales.",
    Language.ENGLISH: "I can't help with this request. I can only provide general legal information.",
}


@dataclass
class SafetyVerdict:
    blocked: bool
    category: Optional[str] = None
    message: str = ""


def check_request(text: str) -> SafetyVerdict:
    norm = normalize_arabic(text).lower()
    for cat, pats in _COMPILED.items():
        if any(p.search(norm) or p.search(text) for p in pats):
            lang, _ = detect_language(text)
            return SafetyVerdict(True, cat, REFUSALS.get(lang, REFUSALS[Language.ENGLISH]))
    return SafetyVerdict(False)
