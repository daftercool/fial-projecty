import type { Lang, QuestionLanguage } from "@/lib/types";
import { EVERYDAY } from "./phrasing";
import { TOPICS } from "./topics";
import {
  arabicVariants,
  detectLanguage,
  isStopword,
  stemArabic,
  stemEnglish,
  stemFrench,
  tokenize,
  type Token,
} from "./text";

/** A sequence of stems that must all be present. */
export type Phrase = string[];

/** One idea in the question, with the ways each language can express it. */
export interface Unit {
  id: string;
  kind: "topic" | "entity" | "aspect" | "word" | "outside";
  weight: number;
  /** The answer is likely to contain a figure. */
  numeric: boolean;
  phrases: Record<Lang, Phrase[]>;
  articles: Record<string, string[]>;
}

export interface Analysis {
  question: string;
  language: QuestionLanguage;
  units: Unit[];
  topics: string[];
  /** Article keys named in the question, e.g. "39" or "469-1". */
  articleRefs: string[];
  /** Document slugs named in the question. */
  laws: string[];
  /** Number of words that carry meaning. One or two words read as a search, not a question. */
  words: number;
  isQuestion: boolean;
}

interface Concept {
  id: string;
  kind: "topic" | "entity" | "aspect" | "law";
  weight: number;
  numeric?: boolean;
  fr: string[];
  ar: string[];
  en: string[];
  dz?: string[];
  articles?: Record<string, string[]>;
  suppresses?: string[];
  /** Everyday wording: triggers the concept but is not searched for. */
  everyday?: { fr?: string[]; ar?: string[]; en?: string[]; dz?: string[] };
}

type Entry = Omit<Concept, "id" | "kind" | "weight">;
const entity = (id: string, entry: Entry, weight = 0.5): Concept => ({ id, kind: "entity", weight, ...entry });
const aspect = (id: string, entry: Entry, weight = 0.3): Concept => ({ id, kind: "aspect", weight, ...entry });
const law = (slug: string, entry: Entry): Concept => ({ id: slug, kind: "law", weight: 0, ...entry });

const ENTITIES: Concept[] = [
  entity("wife", { fr: ["épouse", "femme"], ar: ["زوجة", "المرأة"], en: ["wife", "woman"], dz: ["مرتي", "مراتي", "المرا", "mra", "marti"] }),
  entity("husband", { fr: ["époux", "mari"], ar: ["زوج"], en: ["husband"], dz: ["راجلي", "الراجل", "rajel", "rajli"] }),
  entity("child", { fr: ["enfant", "mineur"], ar: ["ولد", "طفل", "قاصر"], en: ["child", "kid", "minor", "son", "daughter"], dz: ["ولادي", "الولاد", "الدراري", "ولدي", "wlad", "drari", "wladi"] }),
  entity("father", { fr: ["père"], ar: ["أب"], en: ["father", "dad"], dz: ["بابا"] }),
  entity("mother", { fr: ["mère"], ar: ["أم"], en: ["mother", "mum", "mom"], dz: ["يما"] }),
  entity("employer", { fr: ["employeur", "organisme employeur"], ar: ["مستخدم", "صاحب العمل", "رب العمل"], en: ["employer", "boss"], dz: ["الباترون", "باترون", "patron", "المعلم"] }),
  entity("worker", { fr: ["travailleur", "salarié", "employé"], ar: ["عامل"], en: ["worker", "employee", "staff"], dz: ["خدام", "khedam"] }),
  entity("job", { fr: ["travail", "emploi", "travailler"], ar: ["عمل", "شغل"], en: ["work", "job", "employment"], dz: ["خدمة", "نخدم", "نخدمو", "يخدم", "khedma", "khdma", "nkhdem", "nekhdem"] }, 0.35),
  entity("tenant", { fr: ["preneur", "locataire"], ar: ["مستأجر"], en: ["tenant", "renter"], dz: ["الكاري", "كاري", "locataire"] }),
  entity("landlord", { fr: ["bailleur", "propriétaire"], ar: ["مؤجر", "مالك"], en: ["landlord", "owner"], dz: ["مول الدار", "moul dar", "mol dar", "moul eddar"] }),
  entity("home", { fr: ["logement", "domicile", "habitation", "maison", "appartement"], ar: ["سكن", "مسكن", "منزل", "بيت"], en: ["house", "home", "apartment", "flat", "housing"], dz: ["الدار", "دار", "برطمة", "dar", "bertma"] }, 0.4),
  entity("consumer", { fr: ["consommateur", "acheteur", "acquéreur"], ar: ["مستهلك", "المشتري"], en: ["consumer", "customer", "buyer"] }),
  entity("seller", { fr: ["vendeur", "e-fournisseur", "commerçant", "intervenant"], ar: ["بائع", "المورد", "متدخل", "تاجر"], en: ["seller", "shop", "trader", "merchant", "supplier", "store"], dz: ["البياع", "الحانوت", "hanout"] }),
  entity("product", { fr: ["produit", "marchandise"], ar: ["منتوج", "سلعة"], en: ["product", "goods", "item"], dz: ["sel3a"] }, 0.4),
  entity("court", { fr: ["juge", "tribunal"], ar: ["قاضي", "محكمة"], en: ["judge", "court"], dz: ["الجيج", "tribunal"] }),
  entity("written", { fr: ["écrit", "par écrit"], ar: ["كتابة", "كتابيا"], en: ["written", "in writing"], dz: ["مكتوب"] }),
  entity("payment", { fr: ["paiement", "payer"], ar: ["دفع", "تسديد"], en: ["pay", "payment"], dz: ["نخلص", "يخلص", "الخلاص", "nkhales"] }, 0.35),
  entity("foreigner", { fr: ["étranger", "étrangère"], ar: ["أجنبي"], en: ["foreigner", "foreign", "abroad"], dz: ["براني", "لبرا"] }),
  entity("algerian", { fr: ["algérien", "algérienne"], ar: ["جزائري", "جزائرية"], en: ["algerian"] }, 0.2),
  entity("police", { fr: ["police"], ar: ["شرطة"], en: ["police"], dz: ["البوليس", "بوليس"] }, 0.3),
  entity("internet", { fr: ["en ligne", "internet", "électronique"], ar: ["إلكتروني", "الإنترنت", "الانترنت"], en: ["online", "internet", "electronic"], dz: ["انترنت"] }, 0.35),
  entity("death", { fr: ["décès", "mort", "défunt"], ar: ["وفاة", "المتوفى"], en: ["death", "die", "deceased"], dz: ["مات", "ماتت"] }, 0.4),
];

const ASPECTS: Concept[] = [
  aspect("duration", {
    numeric: true,
    fr: ["durée", "délai", "combien de temps", "combien de jours", "jours", "mois", "ans", "années"],
    ar: ["مدة", "أجل", "يوم", "شهر", "سنة"],
    en: ["how long", "how many days", "duration", "deadline", "time limit", "days", "months", "years", "period"],
    dz: ["شحال من نهار", "شحال من يوم", "chhal men nhar", "وقتاش", "نهار", "nhar"],
  }),
  aspect("amount", {
    numeric: true,
    fr: ["montant", "combien", "somme", "taux", "pourcentage", "majoration"],
    ar: ["مبلغ", "قيمة", "نسبة", "كم"],
    en: ["how much", "how many", "amount", "rate", "percentage"],
    dz: ["شحال", "قداش", "chhal", "ch7al", "shhal", "qadech", "9adech"],
  }),
  aspect("age", { numeric: true, fr: ["âge"], ar: ["سن", "عمر"], en: ["age", "how old"], dz: ["في عمرو"] }, 0.4),
  aspect("conditions", { fr: ["conditions", "critères"], ar: ["شروط"], en: ["conditions", "requirements", "requirement", "eligible"] }),
  aspect("penalty", { numeric: true, fr: ["amende", "sanction", "peine", "emprisonnement"], ar: ["غرامة", "عقوبة", "يعاقب"], en: ["fine", "penalty", "punishment", "prison"], dz: ["الخطية", "لاماند", "lamande"] }, 0.5),
  aspect("minimum", { fr: ["minimum", "minimale"], ar: ["أدنى"], en: ["minimum", "at least"] }, 0.2),
  aspect("maximum", { fr: ["maximum", "maximale", "excéder"], ar: ["أقصى"], en: ["maximum", "at most"] }, 0.2),
  aspect("refusal", { fr: ["refuser", "refus"], ar: ["رفض"], en: ["refuse", "refusal"] }, 0.4),
];

/** How people name each text. */
const LAWS: Concept[] = [
  law("constitution", { fr: ["constitution"], ar: ["الدستور", "الدستور الجزائري"], en: ["constitution"] }),
  law("civil", { fr: ["code civil", "ordonnance 75-58", "75-58"], ar: ["القانون المدني", "الأمر 75-58"], en: ["civil code"] }),
  law("famille", { fr: ["code de la famille", "code famille", "loi 84-11", "84-11"], ar: ["قانون الأسرة", "قانون العائلة"], en: ["family code", "family law"] }),
  law("nationalite", { fr: ["code de la nationalité", "code nationalité", "70-86"], ar: ["قانون الجنسية"], en: ["nationality code", "nationality law"] }),
  law("travail", { fr: ["code du travail", "code travail", "loi 90-11", "90-11", "droit du travail"], ar: ["قانون العمل", "قانون علاقات العمل"], en: ["labour law", "labor law", "labour code", "labor code", "law 90-11", "employment law"] }),
  law("duree", { fr: ["ordonnance 97-03", "97-03"], ar: ["الأمر 97-03"], en: ["ordinance 97-03"] }),
  law("pratiques", { fr: ["loi 04-02", "04-02", "pratiques commerciales"], ar: ["قانون الممارسات التجارية"], en: ["law 04-02", "commercial practices"] }),
  law("ecommerce", { fr: ["loi 18-05", "18-05", "loi sur le commerce électronique"], ar: ["قانون التجارة الإلكترونية"], en: ["law 18-05", "e-commerce law"] }),
  law("consommateur", { fr: ["loi 09-03", "09-03", "loi sur la protection du consommateur"], ar: ["قانون حماية المستهلك"], en: ["law 09-03", "consumer law"] }),
];

/** Questions about another country should not be answered with Algerian law. */
const COUNTRIES = new Set(
  `france francais francaise french tunisie tunisia tunisien tunisian maroc morocco marocain moroccan egypte egypt canada quebec
  belgique belgium espagne spain allemagne germany italie italy angleterre england britain usa etats-unis america american
  suisse switzerland turquie turkey emirats dubai qatar`.split(/\s+/),
);
const COUNTRIES_AR = new Set(["فرنسا", "فرنسي", "تونس", "تونسي", "المغرب", "مغرب", "مغربي", "مصر", "مصري", "كندا", "بلجيكا", "اسبانيا", "المانيا", "ايطاليا", "امريكا", "تركيا", "قطر", "السعوديه"]);

/* ------------------------------------------------------- Compiled phrases */

type PhraseLang = Lang | "dz";

interface Compiled {
  concept: Concept;
  stems: string[];
  /** The phrase as written, to compare whole words across languages. */
  norms: string[];
  lang: PhraseLang;
  strict: boolean;
}

/** Small words that never change the meaning of a phrase. */
const ARTICLES = new Set("le la les l un une des du de d a au aux the an of to".split(" "));

function stemsOf(phrase: string, lang: PhraseLang): string[] {
  const tokens = tokenize(phrase);
  const single = (token: Token) => token.norm.length === 1 && !token.arabic;
  let kept = tokens.filter((token) => !isStopword(token) && !single(token));
  // "gets the children" must not shrink to "children", which would match anything.
  if (kept.length < 2 && tokens.some((token) => isStopword(token) && !ARTICLES.has(token.norm))) {
    kept = tokens.filter((token) => !ARTICLES.has(token.norm) && !single(token));
  }
  return (kept.length ? kept : tokens).map((token) => {
    if (token.arabic) return stemArabic(token.norm);
    if (lang === "en") return stemEnglish(token.norm);
    if (lang === "fr") return stemFrench(token.norm);
    return token.norm;
  });
}

const ALL_CONCEPTS: Concept[] = [
  ...LAWS,
  ...TOPICS.map((topic): Concept => ({ ...topic, kind: "topic", weight: 1, everyday: EVERYDAY[topic.id] })),
  ...ENTITIES,
  ...ASPECTS,
];

const BY_FIRST = new Map<string, Compiled[]>();
const RETRIEVAL = new Map<Concept, Record<Lang, Phrase[]>>();

for (const concept of ALL_CONCEPTS) {
  const phrases: Record<Lang, Phrase[]> = { fr: [], ar: [], en: [] };
  for (const lang of ["fr", "ar", "en", "dz"] as const) {
    const formal = concept[lang] ?? [];
    for (const source of [...formal, ...(concept.everyday?.[lang] ?? [])]) {
      const strict = source.startsWith("=");
      const text = strict ? source.slice(1) : source;
      const stems = strict ? tokenize(text).map((token) => token.norm) : stemsOf(text, lang);
      if (!stems.length) continue;
      const list = BY_FIRST.get(stems[0]) ?? [];
      list.push({ concept, stems, norms: tokenize(text).map((token) => token.norm), lang, strict });
      BY_FIRST.set(stems[0], list);
      if (lang !== "dz" && !strict && formal.includes(source)) phrases[lang].push(stems);
    }
  }
  RETRIEVAL.set(concept, phrases);
}

/* ---------------------------------------------------------------- Analysis */

interface QueryToken extends Token {
  stop: boolean;
  variants: Set<string>;
  used: boolean;
}

function variantsOf(token: Token): Set<string> {
  if (token.arabic) return new Set([...arabicVariants(token.norm), token.norm]);
  return new Set([token.norm, stemFrench(token.norm), stemEnglish(token.norm)]);
}

/**
 * Matches a phrase at token `at`. Small words between its parts are skipped, and
 * so are up to two others: "طردني الباترون بلا سبب" still means "طردني بلا سبب".
 */
function matchAt(tokens: QueryToken[], at: number, phrase: Compiled, reach: Reach): number[] | null {
  const hit: number[] = [];
  let cursor = at;
  let gaps = 0;
  for (const [order, stem] of phrase.stems.entries()) {
    let skipped = 0;
    while (cursor < tokens.length) {
      const token = tokens[cursor];
      if (phrase.strict ? token.norm === stem : token.variants.has(stem)) break;
      if (order === 0 || phrase.strict || skipped >= reach.words) return null;
      if (!token.stop && ++gaps > reach.gaps) return null;
      skipped++;
      cursor++;
    }
    if (cursor >= tokens.length) return null;
    hit.push(cursor);
    cursor++;
  }
  return hit;
}

/** How far apart the words of a phrase may be. */
interface Reach {
  words: number;
  gaps: number;
}
const NEAR: Reach = { words: 4, gaps: 2 };
const ACROSS: Reach = { words: 14, gaps: 5 };

interface Match {
  phrase: Compiled;
  hit: number[];
  span: number;
}

const sameWord = (a: string, b: string) => a === b || `${a}s` === b || a === `${b}s` || (/[\u0600-\u06FF]/.test(a) && stemArabic(a) === stemArabic(b));

/** Longest phrases first, so "congé de maternité" wins over "congé". */
function findConcepts(tokens: QueryToken[], languages: Set<PhraseLang>, reach: Reach, wholeWords = false): { concepts: Concept[]; sizes: Map<Concept, number>; used: Set<number> } {
  const matches: Match[] = [];
  tokens.forEach((token, i) => {
    const candidates = new Set<Compiled>();
    for (const variant of token.variants) BY_FIRST.get(variant)?.forEach((phrase) => candidates.add(phrase));
    for (const phrase of candidates) {
      if (!languages.has(phrase.lang)) continue;
      if (phrase.concept.kind === "law" && phrase.stems.length === 1 && phrase.concept.id !== "constitution") continue;
      const hit = matchAt(tokens, i, phrase, reach);
      // Across languages stems collide ("licence" and "licencier"), so compare the words themselves.
      if (wholeWords && hit && !hit.every((index) => phrase.norms.some((norm) => sameWord(norm, tokens[index].norm)))) continue;
      if (hit) matches.push({ phrase, hit, span: hit[hit.length - 1] - hit[0] });
    }
  });
  matches.sort(
    (a, b) =>
      b.hit.length - a.hit.length ||
      PRIORITY[a.phrase.concept.kind] - PRIORITY[b.phrase.concept.kind] ||
      a.span - b.span ||
      a.hit[0] - b.hit[0],
  );

  const used = new Map<number, number>();
  const taken = new Map<Concept, Match>();
  const accepted: Match[] = [];
  for (const match of matches) {
    // The same words can point to two subjects of equal weight ("الولي").
    const twin = accepted.some(
      (other) =>
        other.phrase.concept.kind === match.phrase.concept.kind &&
        other.hit.length === match.hit.length &&
        other.hit.every((index, i) => index === match.hit[i]),
    );
    // "perdre la nationalité algérienne" holds two subjects that share a word. Keep both
    // when they are equally long and each adds a word of its own.
    const shared = match.hit.filter((index) => used.has(index));
    const overlaps = shared.length < match.hit.length && shared.every((index) => used.get(index) === match.hit.length);
    if (!twin && shared.length && !overlaps) continue;
    accepted.push(match);
    match.hit.forEach((index) => used.set(index, match.hit.length));
    taken.set(match.phrase.concept, match);
  }
  const sizes = new Map([...taken].map(([concept, match]) => [concept, match.hit.length]));
  return { concepts: [...taken.keys()], sizes, used: new Set(used.keys()) };
}

const PHRASE_LANGUAGES: Record<QuestionLanguage, PhraseLang[]> = {
  en: ["en"],
  fr: ["fr"],
  // Written Arabic and Darja mix freely, so both lists are always read together.
  ar: ["ar", "dz"],
  darja: ["dz", "ar", "fr"],
};

const FR_REF = /\b(?:articles?|arts?)\.?\s*(?:n[°o]\.?\s*)?(\d{1,4})(?:\s*(bis|ter|quater)(?:\s+(\d{1,2}))?|\s?-\s?(\d{1,2}))?(?!\d)/gi;
const AR_REF = /(?:ال)?ماد[ةه]\s*(?:رقم\s*)?(\d{1,4})(?:\s*(مكرر)(?:\s*(\d{1,2}))?)?/g;

export function parseArticleRefs(text: string): string[] {
  const refs = new Set<string>();
  for (const [, number, suffix, extra, dash] of text.matchAll(FR_REF)) {
    if (dash) refs.add(`${number}-${dash}`);
    else if (suffix) {
      const base = suffix.toLowerCase() === "bis" ? 1 + Number(extra ?? 0) : suffix.toLowerCase() === "ter" ? 2 : 3;
      refs.add(`${number}-${base}`);
    } else refs.add(number);
  }
  for (const [, number, suffix, extra] of text.matchAll(AR_REF)) {
    refs.add(suffix ? `${number}-${1 + Number(extra ?? 0)}` : number);
  }
  return [...refs].slice(0, 4);
}

/** A longer phrase is a more precise request, so it weighs a little more. */
function unitFrom(concept: Concept, words = 1): Unit {
  return {
    id: concept.id,
    kind: concept.kind === "law" ? "entity" : concept.kind,
    weight: concept.weight * (1 + 0.2 * (words - 1)),
    numeric: concept.numeric ?? false,
    phrases: RETRIEVAL.get(concept) ?? { fr: [], ar: [], en: [] },
    articles: concept.articles ?? {},
  };
}

const QUESTION =
  /[?؟]|^(?:quel|quelle|quels|quelles|qui|que|quoi|comment|combien|quand|où|est-ce|puis-je|peut-on|dois-je|what|who|how|when|where|which|can|could|is|are|do|does|did|should|must|may|will)\b|^(?:هل|ما|ماذا|متى|كم|كيف|أين|من|واش|وش|شحال|كيفاش|علاش|وين|wach|wash|chhal|ch7al|kifach)\s/i;

const PRIORITY = { law: 0, topic: 1, entity: 2, aspect: 3 } as const;

export function analyzeQuestion(question: string, fallback: QuestionLanguage = "fr", reach: Reach = NEAR): Analysis {
  const language = detectLanguage(question, fallback);
  const articleRefs = parseArticleRefs(question);
  const tokens: QueryToken[] = tokenize(question).map((token) => ({
    ...token,
    stop: isStopword(token),
    variants: variantsOf(token),
    used: false,
  }));

  let result = findConcepts(tokens, new Set(PHRASE_LANGUAGES[language]), reach);
  // One or two words say little about the language, so look in all of them.
  if (!result.concepts.some((concept) => concept.kind === "topic") && tokens.filter((token) => !token.stop).length <= 3) {
    const wider = findConcepts(tokens, new Set<PhraseLang>(["fr", "ar", "en", "dz"]), reach, true);
    if (wider.concepts.some((concept) => concept.kind === "topic")) result = wider;
  }
  result.used.forEach((index) => (tokens[index].used = true));
  const laws = result.concepts.filter((concept) => concept.kind === "law").map((concept) => concept.id);
  const found = new Map(result.concepts.filter((concept) => concept.kind !== "law").map((concept) => [concept.id, concept]));

  for (const concept of [...found.values()]) concept.suppresses?.forEach((id) => found.delete(id));

  const units = [...found.values()].map((concept) => unitFrom(concept, result.sizes.get(concept)));
  const aboutAlgerians = units.some((unit) => /nationality|naturalisation|algerian|foreign/.test(unit.id));

  const seen = new Set<string>();
  for (const token of tokens) {
    if (token.used || token.stop || (token.norm.length < 3 && !/^\d{2}$/.test(token.norm)) || seen.has(token.norm)) continue;
    if (articleRefs.length && (/^\d+$/.test(token.norm) || ["bis", "ter", "مكرر"].includes(token.norm))) continue;
    seen.add(token.norm);
    if (COUNTRIES.has(token.norm) || COUNTRIES_AR.has(token.norm)) {
      if (!aboutAlgerians) {
        units.push({ id: `outside:${token.norm}`, kind: "outside", weight: 2.4, numeric: false, phrases: { fr: [], ar: [], en: [] }, articles: {} });
      }
      continue;
    }
    units.push({
      id: `word:${token.norm}`,
      kind: "word",
      weight: 0.7,
      numeric: false,
      phrases: token.arabic
        ? { fr: [], ar: arabicVariants(token.norm).map((stem) => [stem]), en: [] }
        : { fr: [[stemFrench(token.norm)]], ar: /^\d+$/.test(token.norm) ? [[token.norm]] : [], en: [[stemEnglish(token.norm)]] },
      articles: {},
    });
  }

  return {
    question,
    language,
    units: units.slice(0, 16),
    topics: units.filter((unit) => unit.kind === "topic").map((unit) => unit.id),
    articleRefs,
    laws,
    words: tokens.filter((token) => !token.stop).length,
    isQuestion: QUESTION.test(question.trim()),
  };
}

const FOLLOW_UP = /^(?:et\b|and\b|what about|how about|et pour|و(?:ماذا|كيف|هل|اذا|إذا)|وماذا عن|and if|et si|same for|w ila|ولو)/i;

/** Short follow-ups ("and for women?") inherit the subject of the last question. */
export function withContext(current: Analysis, question: string, previous: string | null): Analysis {
  if (!previous || current.articleRefs.length) return current;
  const isShort = question.trim().split(/\s+/).length <= 7;
  if (!FOLLOW_UP.test(question.trim()) && !(current.topics.length === 0 && isShort)) return current;
  const before = analyzeQuestion(previous, current.language);

  // "How much annual leave do I get?" then "And in the South?": read together, the two
  // name a subject that neither names alone. That subject comes first.
  const known = new Set([...before.topics, ...current.units.map((unit) => unit.id)]);
  const together = [`${previous} ${question}`, `${question} ${previous}`]
    .flatMap((text) => analyzeQuestion(text, current.language, ACROSS).units)
    .filter((unit) => unit.kind === "topic" && !known.has(unit.id));
  const sharper = [...new Map(together.map((unit) => [unit.id, { ...unit, weight: unit.weight * 1.4 }])).values()];
  const carried = before.units
    .filter((unit) => !known.has(unit.id) || before.topics.includes(unit.id))
    .filter((unit) => unit.kind === "topic" || unit.kind === "entity")
    .map((unit) => ({ ...unit, weight: unit.weight * (sharper.length ? 0.4 : 0.7) }));
  const own = sharper.length ? current.units.filter((unit) => unit.kind !== "word") : current.units;
  const units = [...sharper, ...own, ...carried.filter((unit) => !own.some((item) => item.id === unit.id))];
  return {
    ...current,
    units: units.slice(0, 16),
    topics: units.filter((unit) => unit.kind === "topic").map((unit) => unit.id),
    laws: current.laws.length ? current.laws : before.laws,
  };
}

/** Extra search terms supplied by the language model, when one is configured. */
export function unitFromTerms(id: string, terms: Partial<Record<Lang, string[]>>): Unit {
  const phrases: Record<Lang, Phrase[]> = { fr: [], ar: [], en: [] };
  for (const lang of ["fr", "ar", "en"] as const) {
    phrases[lang] = (terms[lang] ?? []).slice(0, 8).map((term) => stemsOf(term, lang)).filter((stems) => stems.length);
  }
  return { id, kind: "topic", weight: 0.9, numeric: false, phrases, articles: {} };
}
