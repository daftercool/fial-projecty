import type { Lang, QuestionLanguage } from "@/lib/types";

/**
 * Text processing shared by indexing, search and highlighting. The same code
 * runs on the stored articles and on the question, so a match in the index is
 * always a match that can be highlighted on screen.
 */

const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu;
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

export interface Token {
  raw: string;
  start: number;
  end: number;
  arabic: boolean;
  norm: string;
}

export function normalizeArabic(word: string): string {
  return word
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىی]/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ء/g, "")
    .replace(/ک/g, "ك")
    .replace(/[ڨگ]/g, "ق")
    .replace(/ڤ/g, "ف")
    .replace(/پ/g, "ب")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
}

export function normalizeLatin(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    const raw = match[0];
    const arabic = ARABIC.test(raw);
    const norm = arabic ? normalizeArabic(raw) : normalizeLatin(raw);
    if (norm) tokens.push({ raw, start: match.index, end: match.index + raw.length, arabic, norm });
  }
  return tokens;
}

/* ------------------------------------------------------------------ Arabic */

const AR_PREFIXES = ["وال", "فال", "بال", "كال", "ولل", "لل", "ال"];
const AR_SUFFIXES = ["هما", "ها", "هم", "هن", "كم", "نا", "وا", "ان", "ات", "ون", "ين", "يه", "ه", "ي", "ا"];
/** Words whose first و belongs to the root and is not the word "and". */
const AR_ROOT_WAW =
  /^و(?:صي|كال|كيل|لاي|لي|ارث|رث|ثيق|ثاي|اجب|طن|قف|الد|زير|زار|فا|ديع|سيل|سط|حد|ظيف|قا|رش|ضع|قت|صل|فق|سم|اقع|لد|لاد|جود|جه|صف)/;

/** Broken plurals and spelling variants, applied while stemming. */
const AR_IRREGULAR: Record<string, string> = {
  سنو: "سنه", سنت: "سنه", سنين: "سنه", اعوام: "عام", مدت: "مده", مدد: "مده",
  عمال: "عامل", اجور: "اجر", عقود: "عقد", حقوق: "حق", شروط: "شرط", احكام: "حكم",
  ايام: "يوم", اشهر: "شهر", شهور: "شهر", اولاد: "ولد", اطفال: "طفل", ازواج: "زوج",
  ورث: "وارث", ورثه: "وارث", اموال: "مال", محاكم: "محكم", مراه: "مراه", امراه: "مراه",
  مرا: "مراه", امرا: "مراه", نسا: "مراه", رجال: "رجل", اقارب: "قريب", ديون: "دين",
  ارباح: "ربح", اسعار: "سعر", امراض: "مرض", حوادث: "حادث", اضرار: "ضرر", اثار: "اثر",
  املاك: "ملك", مساكن: "مسكن", مهور: "مهر", احزاب: "حزب", اسباب: "سبب", اخطا: "خطا",
  قوان: "قان", مواد: "ماد", اعياد: "عيد", اعمال: "عمل", بنات: "بنت", امهات: "ام",
  ابا: "اب", ابو: "اب", ديار: "دار", وصاي: "وصي", هبات: "هبه", جناي: "جنا", اسابيع: "اسبوع",
  اجانب: "اجنب", لغات: "لغه", كلاب: "كلب", شقق: "شقه", غرف: "غرفه", جيران: "جار", ضيوف: "ضيف", اصحاب: "صاحب",
  مبالغ: "مبلغ", مواعيد: "موعد", رواتب: "راتب", اقساط: "قسط", رسوم: "رسم", مفاتيح: "مفتاح", ابواب: "باب", بنوك: "بنك", ساع: "ساع", بنود: "بند", شهاد: "شهاد", فواتير: "فاتور", مهل: "مهل",
};

export function stemArabic(norm: string): string {
  if (/^\d+$/.test(norm)) return norm;
  if (/^(?:ال)?والد/.test(norm)) return "والد";
  if (/^(?:ال)?بالغ/.test(norm)) return "بالغ";
  if (AR_IRREGULAR[norm]) return AR_IRREGULAR[norm];

  let word = norm;
  let stripped = false;
  for (const prefix of AR_PREFIXES) {
    if (word.startsWith(prefix) && word.length - prefix.length >= 2) {
      word = word.slice(prefix.length);
      stripped = true;
      break;
    }
  }
  if (!stripped && word.startsWith("و") && word.length >= 5 && !AR_ROOT_WAW.test(word)) {
    word = word.slice(1);
  }

  for (let pass = 0; pass < 3; pass++) {
    if (AR_IRREGULAR[word]) return AR_IRREGULAR[word];
    let changed = false;
    for (const suffix of AR_SUFFIXES) {
      if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
        word = word.slice(0, -suffix.length);
        changed = true;
        if (AR_IRREGULAR[word]) return AR_IRREGULAR[word];
      }
    }
    if (!changed) break;
  }
  return word;
}

/** The stem, plus the reading where the first letter is an attached preposition. */
export function arabicVariants(norm: string): string[] {
  const stems = [stemArabic(norm)];
  if (/^[بلفك]/.test(norm) && norm.length >= 5 && !/^(?:بال|كال|فال|لل)/.test(norm)) {
    const other = stemArabic(norm.slice(1));
    if (other.length >= 3 && !stems.includes(other)) stems.push(other);
  }
  return stems;
}

/* ------------------------------------------------------------------ French */

const FR_IRREGULAR: Record<string, string> = {
  travaux: "travail", baux: "bail", lois: "loi", epoux: "epous", ages: "age", ans: "an",
  employeur: "employeur", employeurs: "employeur", employe: "employe", employes: "employe",
  employee: "employe", employees: "employe", nationalite: "nationalite", nationalites: "nationalite",
  paiement: "pay", paiements: "pay", payement: "pay", heritage: "herit", heritages: "herit",
  mois: "mois", temps: "temps", prix: "prix", avis: "avis", abus: "abus", dol: "dol", dot: "dot",
};

const FR_SUFFIXES: [suffix: string, replacement: string, minStem: number][] = [
  ["issement", "", 4], ["atrice", "", 4], ["ateur", "", 4], ["atoire", "", 4], ["ation", "", 4],
  ["ative", "", 4], ["atif", "", 4], ["ition", "", 4], ["ement", "", 3], ["trice", "", 4],
  ["euse", "", 4], ["eur", "", 4], ["ance", "", 4], ["ence", "", 4], ["ivement", "", 4],
  ["ive", "", 4], ["if", "", 4], ["elle", "el", 3], ["ale", "al", 3], ["ite", "", 5],
  ["ique", "", 5], ["iere", "", 4], ["ant", "", 4], ["dre", "d", 3], ["ees", "", 3], ["ee", "", 3],
  ["er", "", 3], ["ir", "", 4], ["ez", "", 3], ["e", "", 3],
];

export function stemFrench(norm: string): string {
  if (norm.length <= 3 || /\d/.test(norm)) return FR_IRREGULAR[norm] ?? norm;
  if (FR_IRREGULAR[norm]) return FR_IRREGULAR[norm];
  let word = norm;
  if (word.endsWith("eaux")) word = word.slice(0, -1);
  else if (word.endsWith("aux") && word.length > 5) word = `${word.slice(0, -3)}al`;
  else if (/[sx]$/.test(word) && word.length > 4) word = word.slice(0, -1);
  if (FR_IRREGULAR[word]) return FR_IRREGULAR[word];
  for (const [suffix, replacement, min] of FR_SUFFIXES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= min) {
      word = word.slice(0, -suffix.length) + replacement;
      break;
    }
  }
  word = word.replace(/([bcdfgklmnprst])\1$/, "$1");
  if (word.length >= 5) word = word.replace(/i$/, "");
  return word;
}

/* ----------------------------------------------------------------- English */

const EN_IRREGULAR: Record<string, string> = {
  children: "child", women: "woman", men: "man", wives: "wife", laid: "lay", fired: "fire",
  paid: "pay", held: "hold", kept: "keep", sold: "sell", bought: "buy", stolen: "steal",
  married: "marry", left: "leave", gave: "give", given: "give", broke: "break", broken: "break", hid: "hide",
  hidden: "hide", lent: "lend", owed: "owe", fell: "fall", found: "find", lost: "lose", sent: "send", took: "take",
  taken: "take", wrote: "write", shown: "show", stole: "steal", stopped: "stop", dies: "die", died: "die", dying: "die", written: "written", heirs: "heir",
};

export function stemEnglish(norm: string): string {
  if (norm.length <= 3 || /\d/.test(norm)) return norm;
  if (EN_IRREGULAR[norm]) return EN_IRREGULAR[norm];
  let word = norm;
  if (word.endsWith("ies") && word.length > 4) word = `${word.slice(0, -3)}y`;
  else if (word.endsWith("sses")) word = word.slice(0, -2);
  else if (word.endsWith("s") && !/(?:ss|us|is)$/.test(word)) word = word.slice(0, -1);
  if (word.endsWith("ing") && word.length > 6) word = word.slice(0, -3);
  else if (word.endsWith("ed") && word.length > 5) word = word.slice(0, -2);
  else if (word.endsWith("ly") && word.length > 6) word = word.slice(0, -2);
  word = word.replace(/([bcdfgkmnprt])\1$/, "$1");
  if (word.endsWith("e") && word.length > 4) word = word.slice(0, -1);
  return word;
}

/* --------------------------------------------------------------- Stopwords */

const words = (list: string) => new Set(list.split(/\s+/).filter(Boolean));

const STOP_FR = words(`
  le la les l un une des de d du au aux et ou a en y dans sur sous par pour avec sans entre vers chez depuis pendant
  ce cet cette ces c ca cela ceci celui celle ceux celles qui que qu quoi dont ou quel quelle quels quelles lequel laquelle
  je j tu il elle on nous vous ils elles me m te t se s lui leur leurs mon ma mes ton ta tes son sa ses notre nos votre vos
  est es suis sont etre ete etait soit serait sera ai as avons avez ont avoir avait eu peut peux peuvent pouvoir puis pourrait
  doit dois doivent devoir faut fait faire font ne n pas plus moins tres aussi ainsi alors comme si lorsque lorsqu quand
  comment pourquoi combien tout toute tous toutes meme memes autre autres chaque certains certaines aucun aucune nul nulle
  article articles art present presente presentes dispositions disposition cas ci dessus dessous apres avant notamment
  conformement prevu prevue prevus prevues vise vises visee visees susvisee loi lois legislation reglementation
  afin donc mais car ni or soit quelque quelques est-ce t-il algerie algeria droit algerien svp merci bonjour`);

const STOP_EN = words(`
  the a an of to in on at by for with from into without within about as is are was were be been being am do does did done
  can could should would may might must shall will i me my mine we us our you your he him his she her it its they them their
  this that these those there here what which who whom whose when where why how if then than so and or but not no nor
  any some all every each more most less least much many long get gets got have has had having make makes need want
  law laws legal algeria under according please tell hello hi thanks someone somebody anyone person people happen happens
  one ones also just really s t d ll re ve m`);

const STOP_AR = words(`
  في من على الي عن ان او و هذا هذه ذلك تلك التي الذي الذين اللذين اللتين كل ما لا لم لن اذا كان كانت يكون تكون يكن قد
  بعد قبل عند مع هو هي هم بين حتي ثم اي غير الا منه منها فيه فيها عليه عليها به بها له لها لهم هل كم متي كيف ماذا اين
  لماذا ماهي ماهو عبر هناك يمكنني يمكننا استطيع بامكاني اريد لدي ايضا كما حسب وفقا طبقا بموجب ماده الماده مواد المواد القانون قانون احكام حاله اعلاه ادناه المذكور
  المذكوره المنصوص منصوص بهذا لهذا وان وهو وهي فان فانه انه انها اما بل لكن ليس يجوز يمكن يجب تم اجل خلال ضمن نفس ذات بعض
  الجزاير جزاير هنا ارجو شكرا سلام السلام عليكم`);

const STOP_DZ = words(`
  واش وش شكون مول واشنو كيفاش كيفاه علاش وين وينتا راني راه راهي راهم رانا نقدر يقدر تقدر نقدرو باش لازم كي تاع نتاع متاع هاد هاذ هادي
  الي اللي لي ولا برك دروك ضرك درك حاب حابه نحب بغيت عندي عندو عندها عندنا بصح يلا لوكان ادا ندير نديرو يدير درت كاين كاينه
  ماكانش مكانش بلا بزاف شويه خويا ختي يا انا نتا نتي هوا هيا تاعي نتاعي تاعو تاعها ديالي
  chkoun wach wash wesh wchno wachnou chno chnou kifach kifash kifah 3lach alach win winta rani rah rahi rahom rana n9der nqder nakder
  ye9der y9der ne9der bach bash lazem ki ta3 nta3 taa ntaa had hadi li lli wela wla bark dork hab n7eb bghit 3andi andi 3ando
  3andha bsah lokan ida ndir ndirou ydir dert kayen kayna makanch makach bezaf bzaf bzf khoya ana nta nti el fi men 3la 3le
  ma la w ila lel lal f b`);

export function isStopword(token: Token): boolean {
  if (token.arabic) return STOP_AR.has(token.norm) || STOP_DZ.has(token.norm);
  return STOP_FR.has(token.norm) || STOP_EN.has(token.norm) || STOP_DZ.has(token.norm);
}

function isStopFor(token: Token, lang: Lang): boolean {
  if (token.arabic) return STOP_AR.has(token.norm);
  return (lang === "en" ? STOP_EN : STOP_FR).has(token.norm) || token.norm.length === 1;
}

/* ---------------------------------------------------------------- Indexing */

export function stemsForToken(token: Token, lang: Lang): string[] {
  if (token.arabic) return arabicVariants(token.norm);
  return [lang === "en" ? stemEnglish(token.norm) : stemFrench(token.norm)];
}

/** Stems for a stored passage, in reading order, without filler words. */
export function indexTerms(text: string, lang: Lang): string[] {
  const terms: string[] = [];
  for (const token of tokenize(text)) {
    if (!isStopFor(token, lang)) terms.push(...stemsForToken(token, lang));
  }
  return terms;
}

/* ------------------------------------------------------ Language detection */

const DARJA_AR =
  /(?:^|\s)(?:و?ا?ش(?:نو|كون)?|واشنو|كيفاش|علاش|وين|شحال|قداش|وقتاش|بزاف|نتاع|تاع|متاع|راني|راه(?:ي|م)?|رانا|كاين|ماكانش|مكانش|نقدر|نقدرو|باش|ندير|نديرو|حاب|نحب|بغيت|نخدم|نخدمو|يخدم|خدام|الباترون|كونجي|الكونجي|طردني|حاوزني|خلصني|ما?خلصنيش|يخلصني|نطلق|نكري|الكرا|كاري|مرتي|مراتي|راجلي|الدراري|السيمانة|شكون|حبيت|نحبس|ولادو|ولادي|شريت|لوكان|دراهمي|تاعي|نتاعي|الشهرية|ما\s?\S{2,}ش)(?=\s|$|[؟?!.،])/;
const DARJA_LATIN =
  /\b(?:wach|wash|wesh|kifach|kifash|kifah|3lach|chhal|ch7al|shhal|qadech|9adech|bezaf|bzaf|nta3|ta3|rani|rahi|kayen|makanch|n9der|nqder|nakder|bach|lazem|ndir|nkhdem|nekhdem|khedma|khdma|tla9|tlaq|zwaj|kra|lekra|chkoun|wa9tach|tardni|hawezni|7awezni|sel3a|drahem|werth|wlad|drari)\b/i;

const FR_HINTS = words(`le la les des du une est et que qui quel quelle quels quelles pour dans sur avec sans comment combien
  puis je mon ma mes son sa ses au aux ce cette il elle ne pas par peut faut doit droit quoi ou si apres entre`);
const EN_HINTS = words(`the is are do does can my how what who when where which for in with to of if must long much many
  should would i you get have a an and or not from after before by there`);

export function detectLanguage(text: string, fallback: QuestionLanguage = "fr"): QuestionLanguage {
  const arabic = (text.match(/[\u0621-\u064A]/g) ?? []).length;
  const latin = (text.match(/[A-Za-zÀ-ÿ]/g) ?? []).length;
  if (arabic > latin) return DARJA_AR.test(text) ? "darja" : "ar";
  if (DARJA_LATIN.test(text) || /\b[a-z]+[379][a-z]+\b/i.test(text)) return "darja";
  let fr = /[éèêàùçôîïœ]/i.test(text) ? 2 : 0;
  let en = 0;
  for (const token of tokenize(text)) {
    if (FR_HINTS.has(token.norm)) fr++;
    if (EN_HINTS.has(token.norm)) en++;
  }
  if (fr === en) return latin ? (fallback === "en" || fallback === "fr" ? fallback : "fr") : fallback;
  return fr > en ? "fr" : "en";
}

/** Language of a stored document. */
export function detectDocumentLanguage(text: string): Lang {
  const sample = text.slice(0, 20000);
  const found = detectLanguage(sample, "fr");
  return found === "ar" || found === "darja" ? "ar" : found;
}
