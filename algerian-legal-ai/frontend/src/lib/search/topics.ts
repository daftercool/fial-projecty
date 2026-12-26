import type { Localized } from "@/lib/types";

/**
 * The analytical index. Like the index at the back of a printed code, each topic
 * points to the articles that matter most. It has two jobs:
 *   1. people can browse it on the Topics page;
 *   2. search uses the terms to link a question in one language to law written
 *      in another, and ranks the listed articles first.
 *
 * `dz` holds Darja, in Arabic or Latin letters. It is only used to understand
 * questions, never to search the law. A phrase starting with "=" must match
 * exactly, small words included.
 */
export type TopicGroup =
  | "family" | "inheritance" | "nationality" | "work" | "housing" | "contracts" | "shopping" | "rights";

export interface Topic {
  id: string;
  group: TopicGroup;
  name: Localized;
  fr: string[];
  ar: string[];
  en: string[];
  dz?: string[];
  /** Document slug to article keys, most important first. */
  articles: Record<string, string[]>;
  /** Topics to ignore when this one matches, to avoid false friends. */
  suppresses?: string[];
}

export const TOPIC_GROUPS: { id: TopicGroup; name: Localized }[] = [
  { id: "family", name: { en: "Family", fr: "Famille", ar: "الأسرة" } },
  { id: "inheritance", name: { en: "Inheritance", fr: "Succession", ar: "الميراث" } },
  { id: "work", name: { en: "Work", fr: "Travail", ar: "العمل" } },
  { id: "housing", name: { en: "Renting", fr: "Location", ar: "الإيجار" } },
  { id: "shopping", name: { en: "Buying and selling", fr: "Achats et ventes", ar: "البيع والشراء" } },
  { id: "contracts", name: { en: "Contracts and damage", fr: "Contrats et dommages", ar: "العقود والتعويض" } },
  { id: "nationality", name: { en: "Nationality", fr: "Nationalité", ar: "الجنسية" } },
  { id: "rights", name: { en: "Rights and freedoms", fr: "Droits et libertés", ar: "الحقوق والحريات" } },
];

type Row = Omit<Topic, "group" | "id" | "name">;
const t = (group: TopicGroup, id: string, en: string, fr: string, ar: string, row: Row): Topic => ({
  id, group, name: { en, fr, ar }, ...row,
});

export const TOPICS: Topic[] = [
  /* ---------------------------------------------------------------- Family */
  t("family", "marriage", "Marriage: conditions", "Mariage : conditions", "الزواج: الشروط", {
    fr: ["mariage", "contrat de mariage", "se marier", "épouser"],
    ar: ["زواج", "عقد الزواج", "أركان الزواج"],
    en: ["marriage", "marry", "get married", "wedding"],
    dz: ["نتزوج", "يتزوج", "تزوج", "zwaj", "zwadj", "nzewej", "ntzewej"],
    articles: { famille: ["9-1", "9", "4", "18"] },
  }),
  t("family", "marriage-age", "Marriage: minimum age", "Mariage : âge légal", "الزواج: السن القانونية", {
    fr: ["âge du mariage", "âge légal du mariage", "capacité de mariage", "âge pour se marier", "âge mariage"],
    ar: ["سن الزواج", "أهلية الزواج", "أهلية الرجل والمرأة في الزواج"],
    en: ["marriage age", "age of marriage", "age to marry", "age for marriage", "old to marry", "old to get married", "age to get married"],
    articles: { famille: ["7"] },
  }),
  t("family", "marriage-impediments", "Who you cannot marry", "Empêchements au mariage", "موانع الزواج", {
    fr: ["empêchements au mariage", "femmes prohibées", "épouser ma cousine", "mariage entre cousins", "épouser une parente"], ar: ["موانع الزواج", "المحرمات من النساء", "الزواج من ابنة العم", "زواج الأقارب"],
    en: ["impediments to marriage", "marry my cousin", "marry a relative", "forbidden to marry", "cannot marry"], dz: ["نتزوج بنت عمي", "بنت خالي"],
    articles: { famille: ["25", "24", "26", "30"] },
  }),
  t("family", "premarital-certificate", "Medical certificate before marriage", "Certificat médical prénuptial", "الشهادة الطبية قبل الزواج", {
    fr: ["certificat prénuptial", "document médical", "certificat médical avant le mariage", "examen prénuptial"],
    ar: ["وثيقة طبية", "فحوصات طبية", "الفحص الطبي قبل الزواج", "شهادة طبية"],
    en: ["premarital certificate", "medical certificate before marriage", "medical test before marriage", "prenuptial medical"],
    articles: { famille: ["7-1"] },
  }),
  t("family", "dowry", "Dowry", "Dot", "الصداق", {
    fr: ["dot", "sadaq", "mahr"], ar: ["صداق", "مهر"], en: ["dowry", "dower", "mahr", "bride price"], dz: ["sda9", "mhar"],
    articles: { famille: ["14", "15", "16", "17"] },
  }),
  t("family", "wali", "Marriage guardian (wali)", "Wali (tuteur matrimonial)", "الولي في الزواج", {
    fr: ["wali", "tuteur matrimonial"], ar: ["ولي", "الولي في الزواج"], en: ["wali", "marriage guardian"],
    articles: { famille: ["11", "13"] },
  }),
  t("family", "polygamy", "Polygamy", "Polygamie", "تعدد الزوجات", {
    fr: ["polygamie", "plus d’une épouse", "deuxième épouse", "deuxième femme", "seconde femme", "deux femmes", "deux épouses", "seconde épouse", "plusieurs épouses", "nouveau mariage"],
    ar: ["تعدد الزوجات", "أكثر من زوجة", "زوجة ثانية", "الزواج الجديد"],
    en: ["polygamy", "second wife", "more than one wife", "several wives", "two wives"],
    dz: ["مرا ثانية", "المرا الثانية", "يعاود الزواج"],
    articles: { famille: ["8", "8-1", "8-2"] },
  }),
  t("family", "engagement", "Engagement", "Fiançailles", "الخطبة", {
    fr: ["fiançailles", "khitba", "fatiha", "fiancé"], ar: ["خطبة", "الفاتحة"], en: ["engagement", "engaged", "khitba", "fiancee"], dz: ["الخطوبة", "khotba"],
    articles: { famille: ["5", "6"] },
  }),
  t("family", "foreign-marriage", "Marriage with a foreigner", "Mariage avec un étranger", "الزواج بالأجانب", {
    fr: ["mariage avec un étranger", "mariage mixte", "mariage avec des étrangers", "épouser un étranger", "épouser une étrangère", "se marier avec un étranger"],
    ar: ["الزواج بالأجانب", "زواج الجزائريين والجزائريات بالأجانب", "الزواج بأجنبي", "الزواج بأجنبية"],
    en: ["marry a foreigner", "marriage with a foreigner", "marry a foreign", "foreign spouse"],
    articles: { famille: ["31"] },
  }),
  t("family", "spouses-duties", "Spouses: duties and property", "Époux : devoirs et biens", "الزوجان: الواجبات والأموال", {
    fr: ["obligations des époux", "devoirs des époux", "patrimoine des époux", "biens des époux", "biens communs"],
    ar: ["واجبات الزوجين", "حقوق الزوجين", "الذمة المالية"],
    en: ["duties of spouses", "spouses duties", "marital property", "property of spouses", "husband and wife duties"],
    articles: { famille: ["36", "37"] },
  }),
  t("family", "filiation", "Paternity", "Filiation et paternité", "النسب", {
    fr: ["filiation", "paternité", "reconnaissance de paternité"], ar: ["نسب", "أبوة", "إثبات النسب"], en: ["paternity", "filiation", "parentage"],
    articles: { famille: ["40", "41", "43", "44"] },
  }),
  t("family", "adoption", "Adoption", "Adoption", "التبني", {
    fr: ["adoption", "adopter", "tabanni"], ar: ["تبني"], en: ["adoption", "adopt"], dz: ["نتبنى"],
    articles: { famille: ["46", "116"] },
  }),
  t("family", "kafala", "Kafala (care of a child)", "Kafala (recueil légal)", "الكفالة", {
    fr: ["recueil légal", "kafala"], ar: ["كفالة طفل", "كفالة", "الولد المكفول"], en: ["kafala", "foster a child", "legal care of a child"], dz: ["كفالة ولد"],
    articles: { famille: ["116", "117", "118", "121"] },
  }),
  t("family", "divorce", "Divorce", "Divorce", "الطلاق", {
    fr: ["divorce", "divorcer", "dissolution du mariage", "répudiation"],
    ar: ["طلاق", "انحلال الزواج", "يحل عقد الزواج"],
    en: ["divorce", "end a marriage", "dissolution of marriage"],
    dz: ["نطلق", "يطلق", "طلقني", "tlaq", "tla9", "ntale9", "ntalla9"],
    articles: { famille: ["48", "49", "53", "54"] },
  }),
  t("family", "divorce-wife", "Divorce requested by the wife", "Divorce à la demande de l’épouse", "التطليق بطلب الزوجة", {
    fr: ["divorce demandé par l’épouse", "demander le divorce", "épouse demande le divorce", "femme demander le divorce", "causes de divorce", "motifs de divorce"],
    ar: ["التطليق", "تطلب التطليق", "أسباب التطليق", "الزوجة تطلب الطلاق", "طلب الطلاق"],
    en: ["wife ask for divorce", "wife divorce", "woman divorce", "ask for a divorce", "grounds for divorce", "file for divorce", "wife request divorce"],
    dz: ["المرا تطلب الطلاق", "نطلب الطلاق", "تطلب الطلاق"],
    articles: { famille: ["53", "54", "53-1"] },
  }),
  t("family", "khol", "Khol' (divorce by compensation)", "Khol'", "الخلع", {
    fr: ["khol’â", "khol", "khoulâ"], ar: ["خلع"], en: ["khula", "khul"], dz: ["kholaa", "khol3", "نخلعو"],
    articles: { famille: ["54"] },
  }),
  t("family", "reconciliation", "Divorce: reconciliation", "Divorce : conciliation", "الطلاق: الصلح", {
    fr: ["conciliation", "tentatives de conciliation", "réconciliation"], ar: ["صلح", "محاولات الصلح"], en: ["reconciliation", "conciliation"],
    articles: { famille: ["49", "56"] },
  }),
  t("family", "idda", "Waiting period (idda)", "Retraite légale (idda)", "العدة", {
    fr: ["retraite légale", "idda"], ar: ["عدة المطلقة", "عدة الوفاة", "عدة الطلاق", "مدة العدة"], en: ["iddah", "idda", "waiting period after divorce"],
    articles: { famille: ["58", "59", "60"] },
  }),
  t("family", "nafaqa", "Maintenance and alimony", "Pension alimentaire", "النفقة", {
    fr: ["pension alimentaire", "entretien de l’épouse", "entretien", "nafaqa"],
    ar: ["نفقة"], en: ["alimony", "maintenance", "financial support"], dz: ["nafa9a", "nafaka", "nafaqa"],
    articles: { famille: ["78", "74", "75", "80"] },
  }),
  t("family", "child-support", "Child support", "Pension des enfants", "نفقة الأولاد", {
    fr: ["pension alimentaire des enfants", "pension des enfants", "entretien des enfants", "entretien de son enfant"],
    ar: ["نفقة الأولاد", "نفقة الولد", "نفقة الأطفال", "نفقة الأبناء", "نفقة المحضون"], en: ["child support", "child maintenance", "support my children", "pay for the children"],
    dz: ["نفقة الولاد", "نفقة الدراري", "نفقة ولادي"],
    articles: { famille: ["75", "76", "78", "80"] },
  }),
  t("family", "custody", "Child custody", "Garde des enfants", "الحضانة", {
    fr: ["droit de garde", "garde des enfants", "garde de l’enfant", "garde", "hadana"],
    ar: ["حضانة", "حق الحضانة", "الحاضنة", "المحضون"],
    en: ["custody", "child custody", "gets the children", "keep the children", "gets the kids", "keep my children"],
    dz: ["يدي الولاد", "تدي الولاد", "الدراري بعد الطلاق", "hadana", "7adana", "لمن يروحو الولاد", "yeddi lwlad"],
    articles: { famille: ["64", "65", "62", "66"] },
  }),
  t("family", "custody-loss", "Losing custody", "Perte de la garde", "سقوط الحضانة", {
    fr: ["perdre la garde", "déchue de son droit de garde", "déchéance de la garde", "remariage de la mère", "mère se remarie", "me remarie enfants"],
    ar: ["سقوط الحضانة", "تسقط الحضانة", "إسقاط الحضانة", "زواج الحاضنة", "يسقط حق الحاضنة"], en: ["lose custody", "losing custody", "mother remarries", "remarry custody", "take custody away"],
    dz: ["ينحيلي الولاد", "نحالي الولاد", "ينحولي الولاد", "تزوجت وولادي"],
    articles: { famille: ["66", "67", "70", "71"] },
  }),
  t("family", "custody-abroad", "Moving abroad with a child", "Partir à l’étranger avec un enfant", "الإقامة في الخارج مع الطفل", {
    fr: ["emmener les enfants à l’étranger", "enfants à l’étranger", "vivre à l’étranger avec enfant", "quitter le pays avec les enfants", "élire domicile dans un pays étranger"],
    ar: ["السفر بالمحضون", "السفر بالأولاد", "الأولاد إلى الخارج", "الإقامة بالخارج مع الأولاد", "يستوطن في بلد أجنبي"], en: ["abroad with kids", "abroad with children", "take my children abroad", "take the kids abroad", "leave the country with my child"],
    dz: ["ندي ولادي للخارج", "الولاد للخارج"],
    articles: { famille: ["69"] },
  }),
  t("family", "custody-home", "Housing after divorce", "Logement après le divorce", "السكن بعد الطلاق", {
    fr: ["logement après le divorce", "logement décent", "domicile conjugal", "logement de la mère"],
    ar: ["سكن الحاضنة", "سكنا ملائما", "بيت الزوجية"],
    en: ["housing after divorce", "home after divorce", "family home", "marital home", "house after divorce"],
    dz: ["السكن بعد الطلاق", "الدار بعد الطلاق"],
    articles: { famille: ["72", "52"] },
  }),
  t("family", "visitation", "Visiting rights", "Droit de visite", "حق الزيارة", {
    fr: ["droit de visite"], ar: ["حق الزيارة"], en: ["visitation", "visiting rights", "see my children", "see the children"], dz: ["نشوف ولادي"],
    articles: { famille: ["64"] },
  }),
  t("family", "guardianship", "Guardianship of minors", "Tutelle des mineurs", "الولاية على القصر", {
    fr: ["tutelle", "tuteur"], ar: ["ولاية", "الولاية على القصر", "ولي"], en: ["guardianship", "legal guardian", "guardian"],
    articles: { famille: ["87", "88", "89"] },
  }),
  t("family", "missing-person", "Missing persons", "Personnes disparues", "المفقود والغائب", {
    fr: ["disparu", "jugement d’absence", "personne disparue"], ar: ["مفقود", "غائب"], en: ["missing person", "disappeared"],
    articles: { famille: ["109", "112", "113", "115"] },
  }),

  /* ----------------------------------------------------------- Inheritance */
  t("inheritance", "inheritance", "Inheritance: general rules", "Succession : règles générales", "الميراث: أحكام عامة", {
    fr: ["succession", "héritage", "hériter", "héritiers", "héritier", "vocation héréditaire"],
    ar: ["ميراث", "إرث", "تركة", "وارث", "ورثة"],
    en: ["inheritance", "inherit", "heirs", "heir", "estate", "=no will", "=without a will", "=without will"],
    dz: ["الورث", "نورث", "يورث", "يورثو", "werth", "wert", "nwert", "nwerto"],
    articles: { famille: ["126", "128", "139", "180"] },
  }),
  t("inheritance", "share-wife", "Share of the wife", "Part de l’épouse", "نصيب الزوجة", {
    fr: ["=part de l’épouse", "part de la veuve", "huitième de la succession", "=l’épouse hérite", "veuve hérite", "femme hérite"],
    ar: ["=نصيب الزوجة", "=ميراث الزوجة", "=نصيب الأرملة", "الثمن", "=الزوجة ترث", "=ترث الزوجة"],
    en: ["wife’s share", "wife inherit", "widow inherit", "share of the wife", "widow’s share", "wife get inheritance"],
    dz: ["الزوجة تورث", "المرا تورث", "حق المرا في الورث"],
    articles: { famille: ["146", "145"] },
  }),
  t("inheritance", "share-husband", "Share of the husband", "Part de l’époux", "نصيب الزوج", {
    fr: ["=part de l’époux", "part du mari", "mari hérite", "veuf"], ar: ["=نصيب الزوج", "=ميراث الزوج"], en: ["husband’s share", "husband inherit", "widower"],
    articles: { famille: ["144", "145"] },
  }),
  t("inheritance", "share-daughter", "Share of daughters", "Part des filles", "نصيب البنات", {
    fr: ["part de la fille", "part des filles", "filles héritent", "fille hérite", "fille hériter"],
    ar: ["نصيب البنت", "نصيب البنات", "ميراث البنت", "ميراث البنات", "البنت ترث"],
    en: ["daughter’s share", "daughter inherit", "daughters inherit", "share of a daughter"],
    dz: ["البنت تورث", "البنات في الورث", "البنات يورثو"],
    articles: { famille: ["144", "147", "155"] },
  }),
  t("inheritance", "share-parents", "Share of parents", "Part des parents", "نصيب الوالدين", {
    fr: ["part de la mère", "part du père", "sixième de la succession", "tiers de la succession"],
    ar: ["نصيب الأم", "نصيب الأب", "السدس"], en: ["mother’s share", "father’s share", "parents inherit"],
    articles: { famille: ["149", "148", "161"] },
  }),
  t("inheritance", "grandchildren", "Grandchildren (tanzil)", "Petits-enfants (tenzil)", "الأحفاد (التنزيل)", {
    fr: ["petits-fils", "petits-enfants", "petites-filles", "tenzil"], ar: ["الأحفاد", "التنزيل", "حفدة"], en: ["grandchildren", "grandson", "granddaughter"],
    articles: { famille: ["169", "170", "171", "172"] },
  }),
  t("inheritance", "unborn", "Unborn children", "Enfant à naître", "الحمل", {
    fr: ["enfant conçu", "enfant à naître", "bébé hérite", "pas encore né"], ar: ["الحمل في الميراث", "الجنين", "نصيب الحمل"], en: ["unborn", "unborn child", "unborn baby"],
    articles: { famille: ["134", "173", "187"] },
  }),
  t("inheritance", "will", "Wills", "Testament", "الوصية", {
    fr: ["testament", "legs", "léguer", "légataire", "testateur"], ar: ["وصية", "الموصي", "الموصى له"],
    en: ["=a will", "=the will", "=my will", "=his will", "=her will", "=last will", "testament", "bequest", "bequeath"],
    dz: ["wsiya", "wsiyya"],
    articles: { famille: ["184", "185", "189", "191"] },
  }),
  t("inheritance", "will-heir", "Wills in favour of an heir", "Testament au profit d’un héritier", "الوصية لوارث", {
    fr: ["testament au profit d’un héritier", "léguer à un héritier", "léguer à mon fils", "léguer à un enfant", "testament enfant", "tiers du patrimoine"],
    ar: ["الوصية لوارث", "وصية لوارث", "أوصي لولدي", "ثلث التركة"], en: ["will to an heir", "leave house child", "leave my house to", "leave to my children", "leave everything to", "disinherit"],
    articles: { famille: ["189", "185"] },
  }),
  t("inheritance", "gift", "Gifts between living people", "Donation", "الهبة", {
    fr: ["donation", "donateur", "donataire", "donner un bien"], ar: ["هبة", "الواهب", "الموهوب له"], en: ["gift", "donation", "donate", "give my house"], dz: ["نهب"],
    articles: { famille: ["202", "206", "211", "204"] },
  }),
  t("inheritance", "gift-revoke", "Taking back a gift", "Révoquer une donation", "الرجوع في الهبة", {
    fr: ["révoquer la donation", "reprendre une donation", "annuler une donation", "reprendre la maison donnée", "parents reprendre"], ar: ["الرجوع في الهبة", "إلغاء الهبة", "استرجاع الهبة"], en: ["take back a gift", "revoke a gift", "cancel a gift", "parents take back", "take back house gave"],
    dz: ["نرجع في الهبة", "نرجع الدار لي عطيتها"],
    articles: { famille: ["211", "212"] },
  }),
  t("inheritance", "waqf", "Waqf", "Waqf (habous)", "الوقف", {
    fr: ["waqf", "habous", "mainmorte"], ar: ["وقف"], en: ["waqf", "endowment"],
    articles: { famille: ["213", "215", "220"] },
  }),
  t("inheritance", "estate-debts", "Debts of the deceased", "Dettes du défunt", "ديون المتوفى", {
    fr: ["dettes du défunt", "dettes de la succession", "frais funéraires"], ar: ["ديون التركة", "ديون المتوفى", "الديون الثابتة"],
    en: ["debts of the deceased", "debts of the estate", "funeral costs", "father’s debts"],
    articles: { famille: ["180"] },
  }),

  /* ----------------------------------------------------------- Nationality */
  t("nationality", "nationality-birth", "Nationality by birth", "Nationalité par filiation", "الجنسية بالنسب", {
    fr: ["nationalité d’origine", "né de père algérien", "né de mère algérienne", "père algérien", "mère algérienne", "nationalité de l’enfant", "né en France", "née en France", "né à l’étranger", "enfant né", "enfant algérien", "nationalité algérienne", "nationalité"],
    ar: ["الجنسية الأصلية", "ولد في الخارج", "ولد في فرنسا", "أم جزائرية", "أب جزائري", "الجنسية الجزائرية", "جنسية"],
    en: ["nationality by birth", "born abroad", "born in france", "child algerian", "algerian mother", "algerian father", "algerian parent", "citizenship", "algerian nationality", "nationality"],
    dz: ["jinsiya", "djinsia", "jensiya"],
    articles: { nationalite: ["6", "7", "8"] },
  }),
  t("nationality", "nationality-marriage", "Nationality by marriage", "Nationalité par mariage", "الجنسية بالزواج", {
    fr: ["nationalité algérienne par le mariage", "nationalité par le mariage", "nationalité mariage", "mariage avec un algérien", "mariage avec une algérienne", "marié à une algérienne", "mariée à un algérien"],
    ar: ["الجنسية الجزائرية بالزواج", "الجنسية بالزواج", "اكتساب الجنسية بالزواج", "الجنسية عن طريق الزواج"],
    en: ["algerian nationality by marriage", "algerian nationality through marriage", "nationality by marriage", "nationality through marriage", "citizenship by marriage", "citizenship through marriage", "marry an algerian", "married to an algerian"],
    articles: { nationalite: ["9-1"] },
  }),
  t("nationality", "naturalisation", "Naturalisation", "Naturalisation", "التجنس", {
    fr: ["naturalisation", "se naturaliser", "acquérir la nationalité algérienne", "demande de nationalité", "obtenir la nationalité"],
    ar: ["تجنس", "اكتساب الجنسية", "الحصول على الجنسية"],
    en: ["naturalisation", "naturalization", "become algerian", "acquire nationality", "get algerian nationality", "apply for citizenship", "apply for nationality"],
    articles: { nationalite: ["10", "11", "12"] },
  }),
  t("nationality", "nationality-loss", "Losing or giving up nationality", "Perte de la nationalité", "فقدان الجنسية", {
    fr: ["perte de la nationalité", "perdre la nationalité", "renoncer à la nationalité", "renonciation à la nationalité"],
    ar: ["فقدان الجنسية", "التخلي عن الجنسية", "يفقد الجنسية"],
    en: ["lose nationality", "loss of nationality", "renounce nationality", "give up nationality", "lose my nationality", "lose my citizenship"],
    articles: { nationalite: ["18", "20"] },
  }),
  t("nationality", "nationality-revocation", "Being stripped of nationality", "Déchéance de la nationalité", "التجريد من الجنسية", {
    fr: ["déchéance de la nationalité", "déchu de la nationalité", "retrait de la nationalité", "déchéance"],
    ar: ["التجريد من الجنسية", "تجريد", "سحب الجنسية"],
    en: ["stripped of nationality", "revocation of nationality", "revoke nationality", "deprivation of nationality", "strip citizenship", "take away nationality", "stripped of citizenship", "stripped of algerian nationality"],
    dz: ["ينحولي الجنسية", "ينحيولي الجنسية"],
    articles: { nationalite: ["22", "22-1", "22-2", "23"] },
  }),
  t("nationality", "nationality-recovery", "Recovering nationality", "Réintégration dans la nationalité", "استرداد الجنسية", {
    fr: ["réintégration dans la nationalité"], ar: ["استرداد الجنسية"], en: ["recover nationality", "regain nationality", "get back my nationality"],
    articles: { nationalite: ["14"] },
  }),
  t("nationality", "nationality-proof", "Proving nationality", "Preuve de la nationalité", "إثبات الجنسية", {
    fr: ["preuve de la nationalité", "prouver la nationalité", "certificat de nationalité"], ar: ["إثبات الجنسية", "شهادة الجنسية"],
    en: ["prove nationality", "proof of nationality", "nationality certificate"], dz: ["certificat nationalité"],
    articles: { nationalite: ["32", "34", "31"] },
  }),

  /* ------------------------------------------------------------------ Work */
  t("work", "working-hours", "Working hours", "Durée du travail", "مدة العمل", {
    fr: ["durée légale du travail", "durée hebdomadaire du travail", "heures de travail", "horaires de travail", "heures par semaine", "temps de travail", "heures semaine"],
    ar: ["المدة القانونية للعمل", "المدة القانونية الأسبوعية للعمل", "ساعات العمل", "مدة العمل", "ساعة في الأسبوع", "ساعات في الأسبوع"],
    en: ["working hours", "hours per week", "work week", "working week", "working time", "hours a week", "hours of work", "hours do i work", "hours can i work", "hours work"],
    dz: ["ساعات الخدمة", "ساعة في السيمانة", "سوايع الخدمة", "ساعة نخدم", "ساعة نخدمو", "se3a nekhdem", "sa3a nkhdem", "swaye3 khedma"],
    articles: { duree: ["2", "3", "7"] },
  }),
  t("work", "break", "Breaks at work", "Temps de pause", "وقت الاستراحة", {
    fr: ["temps de pause", "pause déjeuner", "pause"], ar: ["وقت للاستراحة", "استراحة"], en: ["lunch break", "break at work", "break time"],
    articles: { duree: ["6"] },
  }),
  t("work", "overtime", "Overtime", "Heures supplémentaires", "الساعات الإضافية", {
    fr: ["heures supplémentaires", "heure supplémentaire", "heures sup"], ar: ["ساعات إضافية"], en: ["overtime", "extra hours"],
    dz: ["السوايع الزايدة", "سوايع زايدة", "swaye3 zayda"],
    articles: { travail: ["32", "31"] },
  }),
  t("work", "night-work", "Night work", "Travail de nuit", "العمل الليلي", {
    fr: ["travail de nuit", "travailler la nuit"], ar: ["عمل ليلي", "العمل الليلي"], en: ["night work", "night shift", "work at night"], dz: ["نخدم في الليل", "خدمة الليل"],
    articles: { travail: ["27", "28", "29"] },
  }),
  t("work", "weekly-rest", "Weekly rest day", "Repos hebdomadaire", "الراحة الأسبوعية", {
    fr: ["repos hebdomadaire", "jour de repos", "repos légal", "vendredi"], ar: ["يوم الجمعة", "راحة أسبوعية", "يوم الراحة", "الراحة القانونية", "الراحة الأسبوعية"],
    en: ["weekly rest", "day of rest", "rest day", "weekend", "friday"], dz: ["الجمعة", "نخدم الجمعة"],
    articles: { travail: ["33", "36", "37"] },
  }),
  t("work", "public-holidays", "Public holidays", "Jours fériés", "أيام الأعياد", {
    fr: ["jours fériés", "jour férié", "fêtes légales"], ar: ["أيام الأعياد", "أعياد", "العطل الرسمية"], en: ["public holiday", "public holidays", "bank holiday"],
    articles: { travail: ["34", "35", "36"] },
  }),
  t("work", "annual-leave", "Annual leave", "Congé annuel", "العطلة السنوية", {
    fr: ["congé annuel", "congés payés", "congé rémunéré", "jours de congé", "vacances", "congé", "congés"],
    ar: ["عطلة سنوية", "عطلة مدفوعة الأجر", "عطلة"],
    en: ["annual leave", "paid leave", "vacation", "holidays", "days off", "holiday entitlement", "leave days", "days of leave"],
    dz: ["كونجي", "الكونجي", "conji", "kongi", "congi"],
    articles: { travail: ["41", "39", "40", "42", "52"] },
  }),
  t("work", "south-leave", "Extra leave in the South", "Congé supplémentaire dans le Sud", "العطلة الإضافية في الجنوب", {
    fr: ["congé supplémentaire", "wilayas du Sud", "congé dans le Sud", "travailler dans le Sud"], ar: ["عطلة إضافية", "ولايات الجنوب", "العطلة في الجنوب", "الجنوب"], en: ["extra leave", "southern wilayas", "leave in the south", "tamanrasset", "work in the south", "sahara"],
    dz: ["كونجي في الصحرا", "نخدم في الصحرا", "حاسي مسعود"],
    articles: { travail: ["42"] },
  }),
  t("work", "sick-leave", "Sick leave", "Congé de maladie", "العطلة المرضية", {
    fr: ["congé de maladie", "arrêt maladie", "arrêt de travail", "maladie"], ar: ["عطلة مرضية", "مرض", "إجازة مرضية"], en: ["sick leave", "sickness", "sick", "ill"],
    dz: ["كونجي مالادي", "maladie", "مريض"],
    articles: { travail: ["50", "47", "64"] },
  }),
  t("work", "maternity", "Maternity leave", "Congé de maternité", "عطلة الأمومة", {
    fr: ["congé de maternité", "périodes pré et postnatales", "maternité", "enceinte", "grossesse"],
    ar: ["عطلة الأمومة", "عطلة أمومة", "فترات ما قبل الولادة وما بعدها", "أمومة", "الحامل"],
    en: ["maternity leave", "maternity", "pregnant", "pregnancy"], dz: ["كونجي الولادة", "عطلة الولادة"],
    articles: { travail: ["55"] },
  }),
  t("work", "family-leave", "Leave for family events", "Absences pour événement familial", "الغياب لأسباب عائلية", {
    fr: ["événements familiaux", "absence rémunérée", "congé pour mariage", "congé de paternité", "congé de décès", "congé naissance"],
    ar: ["التغيب", "أحداث عائلية", "غياب مدفوع الأجر", "ازدياد مولود"],
    en: ["leave for a wedding", "bereavement leave", "paternity leave", "family event leave", "leave for marriage", "leave for a death", "compassionate leave"],
    articles: { travail: ["54"] },
  }),
  t("work", "business-leave", "Leave to start a business", "Congé pour création d’entreprise", "عطلة لإنشاء مؤسسة", {
    fr: ["congé pour création d’entreprise", "création d’entreprise", "créer une entreprise"], ar: ["عطلة لإنشاء مؤسسة", "إنشاء مؤسسة"],
    en: ["leave to start a business", "start a business", "create a company", "start my own business", "start a company"], dz: ["نحل مؤسسة", "ندير مؤسسة"],
    articles: { travail: ["56-1", "56-2", "56-3", "56-6"] },
  }),
  t("work", "employment-contract", "Employment contract", "Contrat de travail", "عقد العمل", {
    fr: ["contrat de travail", "relation de travail", "travailler sans contrat"], ar: ["عقد العمل", "علاقة العمل", "عقد عمل"],
    en: ["employment contract", "work contract", "job contract", "contract of employment", "work without a contract"],
    dz: ["كونترا تاع خدمة", "كونترا", "نخدم بلا كونترا", "نخدم بلا عقد", "contrat khedma"],
    articles: { travail: ["8", "9", "10", "11"] },
  }),
  t("work", "fixed-term", "Fixed-term contract", "Contrat à durée déterminée", "العقد محدد المدة", {
    fr: ["durée déterminée", "contrat à durée déterminée", "CDD"], ar: ["عقد محدد المدة", "لمدة محدودة", "مدة محدودة"], en: ["fixed term contract", "fixed term", "temporary contract", "CDD"], dz: ["كونترا محدودة"],
    articles: { travail: ["12", "12-1", "14"] },
  }),
  t("work", "trial-period", "Trial period", "Période d’essai", "الفترة التجريبية", {
    fr: ["période d’essai"], ar: ["مدة تجريبية", "فترة التجربة", "الفترة التجريبية", "المدة التجريبية"], en: ["trial period", "probation", "probationary period"], dz: ["la période d’essai"],
    articles: { travail: ["18", "20", "19"] },
  }),
  t("work", "minimum-age", "Minimum age to work", "Âge minimum pour travailler", "السن الأدنى للعمل", {
    fr: ["âge minimum pour travailler", "âge travailler", "âge de travailler", "âge minimum requis pour un recrutement", "travail des mineurs", "travail des enfants"],
    ar: ["العمر الأدنى للتوظيف", "السن الأدنى للعمل", "تشغيل القصر", "تشغيل الأطفال", "سن العمل"],
    en: ["minimum age to work", "minimum working age", "child labour", "child labor", "age to work", "old to work"],
    articles: { travail: ["15"] },
  }),
  t("work", "dismissal", "Dismissal", "Licenciement", "التسريح", {
    fr: ["licenciement", "licencier", "licencié", "renvoi", "faute grave", "fautes graves", "virer"],
    ar: ["تسريح", "التسريح التأديبي", "خطأ جسيم", "أخطاء جسيمة", "فصل العامل", "فصل من العمل", "طرد العامل", "طرد من العمل"],
    en: ["dismissal", "dismiss", "fired", "fire me", "sacked", "fire an employee", "lose my job", "gross misconduct", "terminate my employment"],
    dz: ["طردني", "حاوزني", "يحاوزني", "يطردني", "خرجني من الخدمة", "tardni", "7awezni", "hawezni", "ytardni", "tredni"],
    articles: { travail: ["73", "73-1", "73-2"] },
  }),
  t("work", "unfair-dismissal", "Unfair dismissal", "Licenciement abusif", "التسريح التعسفي", {
    fr: ["licenciement abusif", "licenciement injustifié", "licencié sans motif", "licencié sans raison", "réintégration du travailleur"],
    ar: ["تسريح تعسفي", "التسريح التعسفي", "تعسفي", "فصل تعسفي", "طرد تعسفي"],
    en: ["unfair dismissal", "wrongful dismissal", "unfairly dismissed", "unfairly fired", "fired without reason", "fired without cause", "fired for no reason"],
    dz: ["طردني بلا سبة", "طردني بلا سبب", "حاوزني بلا سبة", "حاوزني بلا سبب", "tardni bla sebba", "7awezni bla sebba"],
    articles: { travail: ["73-4", "73-3"] },
  }),
  t("work", "notice", "Notice period", "Préavis", "مهلة الإخطار", {
    fr: ["préavis", "délai-congé", "délai de préavis"], ar: ["مهلة العطلة", "إشعار مسبق", "مهلة الإشعار", "مهلة الإخطار"], en: ["notice period", "advance notice", "give notice", "notice before leaving"], dz: ["le préavis"],
    articles: { travail: ["73-5", "73-6", "68"] },
  }),
  t("work", "resignation", "Resignation", "Démission", "الاستقالة", {
    fr: ["démission", "démissionner"], ar: ["استقالة", "يستقيل", "الاستقالة"], en: ["resign", "resignation", "quit", "quit my job", "leave my job"],
    dz: ["نستقيل", "نحبس الخدمة", "نخرج من الخدمة", "nehbes lkhedma"],
    articles: { travail: ["68"] },
  }),
  t("work", "redundancy", "Redundancy", "Compression d’effectifs", "تقليص عدد العمال", {
    fr: ["compression d’effectifs", "licenciement économique", "licenciement collectif", "raisons économiques"],
    ar: ["تقليص عدد العمال", "تقليص العدد", "أسباب اقتصادية", "التسريح الجماعي", "تقليص عدد المستخدمين"], en: ["redundancy", "redundant", "layoff", "laid off", "downsizing", "economic dismissal"],
    articles: { travail: ["69", "70", "71"] },
  }),
  t("work", "work-certificate", "Work certificate", "Certificat de travail", "شهادة العمل", {
    fr: ["certificat de travail", "attestation de travail"], ar: ["شهادة عمل"], en: ["work certificate", "employment certificate", "certificate of employment"], dz: ["شهادة الخدمة", "attestation"],
    articles: { travail: ["67"] },
  }),
  t("work", "wages", "Wages", "Salaire", "الأجر", {
    fr: ["salaire", "rémunération", "paie", "fiche de paie"], ar: ["أجر", "راتب", "مرتب"], en: ["salary", "wage", "wages", "payslip"], dz: ["الشهرية", "شهرية", "chahria", "chahriya"],
    articles: { travail: ["80", "81", "88", "86"] },
  }),
  t("work", "unpaid-wages", "Unpaid wages", "Salaire impayé", "عدم دفع الأجر", {
    fr: ["salaire impayé", "salaire pas payé", "pas payé mon salaire", "salaires impayés", "salaire non payé", "non-paiement du salaire", "retard de salaire", "payer mon salaire", "ne paie pas mon salaire"],
    ar: ["عدم دفع الأجر", "تأخر الأجر", "دفع الأجور", "تسديد دفع المرتب", "لم يدفع أجري"],
    en: ["unpaid wages", "unpaid salary", "not paid my salary", "salary late", "not been paid", "employer not pay", "not paying my salary", "pay my salary"],
    dz: ["ما خلصنيش", "ماخلصنيش", "ما خلصونيش", "makhlasnich", "ma khalsounich", "ma khlesnich"],
    articles: { travail: ["88", "150", "89", "90"] },
  }),
  t("work", "minimum-wage", "Minimum wage", "Salaire minimum (SNMG)", "الأجر الأدنى المضمون", {
    fr: ["salaire national minimum garanti", "SNMG", "SMIG", "salaire minimum"], ar: ["الأجر الوطني الأدنى المضمون", "الأجر الأدنى"], en: ["minimum wage", "minimum salary", "SNMG", "SMIG"], dz: ["السميق", "smig", "snmg"],
    articles: { travail: ["87", "149"] },
  }),
  t("work", "equal-pay", "Equal pay", "Égalité de rémunération", "المساواة في الأجور", {
    fr: ["égalité de rémunération", "travail de valeur égale", "égalité salariale"], ar: ["المساواة في الأجور", "المساواة بين العمال", "العمل المساوي القيمة"], en: ["equal pay", "same salary", "pay gap"],
    articles: { travail: ["84"] },
  }),
  t("work", "workers-rights", "Workers' rights and duties", "Droits et obligations des travailleurs", "حقوق العمال وواجباتهم", {
    fr: ["droits des travailleurs", "droits fondamentaux des travailleurs", "obligations des travailleurs"], ar: ["حقوق العمال", "واجبات العمال"],
    en: ["workers rights", "rights of workers", "employee rights", "employee duties", "workers duties"],
    articles: { travail: ["5", "6", "7"] },
  }),
  t("work", "suspension", "Suspension of employment", "Suspension du contrat de travail", "تعليق علاقة العمل", {
    fr: ["suspension de la relation de travail", "suspension du contrat de travail"], ar: ["تعليق علاقة العمل"], en: ["suspension of employment", "suspended from work", "military service job"],
    articles: { travail: ["64", "65"] },
  }),
  t("work", "internal-rules", "Workplace rules", "Règlement intérieur", "النظام الداخلي", {
    fr: ["règlement intérieur"], ar: ["النظام الداخلي"], en: ["internal rules", "company rules", "workplace rules"],
    articles: { travail: ["75", "77", "78"] },
  }),
  t("work", "foreign-workers", "Foreign workers", "Travailleurs étrangers", "العمال الأجانب", {
    fr: ["travailleurs étrangers", "recruter un étranger"], ar: ["العمال الأجانب", "تشغيل الأجانب"], en: ["foreign workers", "hire a foreigner", "foreign employee"],
    articles: { travail: ["21"] },
  }),
  t("work", "end-of-employment", "End of employment", "Fin de la relation de travail", "انتهاء علاقة العمل", {
    fr: ["cessation de la relation de travail", "fin du contrat de travail", "retraite"], ar: ["إنهاء علاقة العمل", "تنتهي علاقة العمل", "انهاء علاقة العمل", "التقاعد"],
    en: ["end of employment", "employment ends", "retirement", "retire"],
    articles: { travail: ["66"] },
  }),

  /* --------------------------------------------------------------- Renting */
  t("housing", "lease", "Lease: written contract", "Bail : contrat écrit", "الإيجار: العقد المكتوب", {
    fr: ["bail", "contrat de bail", "contrat de location", "bail écrit", "location", "louer"],
    ar: ["إيجار", "عقد الإيجار", "الإيجار كتابة"],
    en: ["lease", "rental contract", "tenancy", "lease agreement", "rental agreement", "renting", "rented"],
    dz: ["كراء", "الكرا", "عقد الكراء", "نكري", "كريت", "كاري دار", "kra", "lekra", "l’kra", "nekri"],
    articles: { civil: ["467-1", "467"] },
  }),
  t("housing", "lease-end", "End of the lease", "Fin du bail", "انتهاء الإيجار", {
    fr: ["fin du bail", "expiration du bail", "expulsion", "expulser le locataire", "expulser", "quitter le logement", "résilier le bail", "durée du bail"],
    ar: ["انتهاء الإيجار", "ينتهي الإيجار", "تنبيه بالإخلاء", "الإخلاء", "إخلاء المسكن", "طرد المستأجر", "مدة الإيجار"],
    en: ["end of lease", "end of the lease", "lease ends", "lease expires", "evict", "eviction", "evicted", "kick out a tenant", "duration of a lease", "length of a lease", "rental period"],
    dz: ["يخرجني من الدار", "خرجني من الدار", "يخرج الكاري", "نخرج من الدار", "yekhrejni men dar"],
    articles: { civil: ["469-2", "502", "503"] },
  }),
  t("housing", "rent", "Rent", "Loyer", "بدل الإيجار", {
    fr: ["loyer", "payer le loyer", "augmentation du loyer", "impayé de loyer", "loyer impayé"], ar: ["بدل الإيجار", "ثمن الكراء"], en: ["rent", "rent increase", "pay the rent", "unpaid rent", "late rent"],
    dz: ["ثمن الكرا", "حق الكرا"],
    articles: { civil: ["498", "467", "499"] },
  }),
  t("housing", "rent-arrears", "Claiming unpaid rent", "Loyers impayés : délai", "المطالبة بالإيجار غير المدفوع", {
    fr: ["loyers impayés", "réclamer des loyers", "loyers en retard", "arriérés de loyer"], ar: ["المطالبة بالإيجار", "إيجار غير مدفوع", "تقادم الإيجار"], en: ["claim unpaid rent", "rent arrears", "unpaid rent", "years of rent"], dz: ["الكرا لي ما خلصوش"],
    articles: { civil: ["309", "498"] },
  }),
  t("housing", "lease-repairs", "Repairs in a rented home", "Réparations du logement loué", "ترميم المسكن المؤجر", {
    fr: ["réparations", "réparations locatives", "réparation du logement", "travaux dans le logement", "entretenir la chose louée", "réparations nécessaires"],
    ar: ["صيانة العين المؤجرة", "ترميمات", "الترميمات التأجيرية", "إصلاحات", "الترميمات الضرورية"],
    en: ["repairs", "landlord repairs", "pays for repairs", "pay for repairs", "leaking roof", "water leak"], dz: ["التصليحات", "يصلح الدار", "نصلح الدار"],
    articles: { civil: ["479", "480", "494", "482"] },
  }),
  t("housing", "lease-sale", "Sale of a rented home", "Vente du logement loué", "بيع العين المؤجرة", {
    fr: ["vendre le logement", "vente du logement loué", "transfert de la propriété de la chose louée", "propriétaire vend", "propriétaire vendre", "vendre pendant le bail", "nouveau propriétaire"],
    ar: ["انتقلت ملكية العين المؤجرة", "بيع العين المؤجرة", "باع المؤجر", "بيع المسكن المؤجر", "بيع السكن المؤجر", "المالك الجديد"],
    en: ["landlord sells", "landlord sell", "sell the house while rented", "sell a rented", "sale of a rented home", "new owner", "home is sold"], dz: ["باع الدار", "مول الدار باع", "يبيع الدار"],
    articles: { civil: ["469-4", "469-5"] },
  }),
  t("housing", "lease-death", "Death of the tenant", "Décès du locataire", "وفاة المستأجر", {
    fr: ["décès du locataire", "locataire est mort", "locataire décédé", "mort du locataire", "bail transmissible aux héritiers", "décès du preneur"], ar: ["وفاة المستأجر", "ينتقل الإيجار إلى الورثة"], en: ["tenant dies", "death of the tenant", "tenant died"],
    articles: { civil: ["469-3"] },
  }),
  t("housing", "sublet", "Subletting", "Sous-location", "الإيجار من الباطن", {
    fr: ["sous-location", "sous-louer", "céder le bail", "cession du bail"], ar: ["إيجار من الباطن", "إيجار فرعي", "التنازل عن الإيجار", "المستأجر الفرعي"], en: ["sublet", "sublease", "subletting", "assign the lease"],
    dz: ["نعاود نكري", "يعاود يكري"],
    articles: { civil: ["505", "506", "507"] },
  }),
  t("housing", "deposit", "Rent guarantee", "Garantie du loyer", "ضمان بدل الإيجار", {
    fr: ["dépôt de garantie", "caution du loyer", "caution"], ar: ["كفالة لضمان الوفاء ببدل الإيجار", "ضمان الكراء"], en: ["security deposit", "rental deposit", "deposit"], dz: ["la caution", "الكوسيون"],
    articles: { civil: ["500", "501"] },
  }),
  t("housing", "tenant-duties", "Tenant’s obligations", "Obligations du locataire", "التزامات المستأجر", {
    fr: ["obligations du locataire", "obligations du preneur"], ar: ["التزامات المستأجر"], en: ["tenant’s obligations", "tenant duties", "obligations of the tenant"],
    articles: { civil: ["491", "495", "497", "492"] },
  }),
  t("housing", "landlord-duties", "Landlord’s obligations", "Obligations du propriétaire", "التزامات المؤجر", {
    fr: ["obligations du bailleur", "obligations du propriétaire"], ar: ["التزامات المؤجر"], en: ["landlord’s obligations", "landlord duties", "obligations of the landlord"],
    articles: { civil: ["476", "479", "483", "488"] },
  }),

  /* ----------------------------------------------------- Buying and selling */
  t("shopping", "online-returns", "Returning an online purchase", "Retour d’un achat en ligne", "إرجاع سلعة مشتراة عبر الإنترنت", {
    fr: ["retourner un achat", "retour d’un produit", "retourner un produit", "remboursement", "rembourser", "réexpédier le produit", "réexpédier la marchandise", "article non conforme", "achat en ligne", "acheté en ligne"],
    ar: ["إعادة إرسال المنتوج", "إعادة إرسال السلعة", "إرجاع المبالغ المدفوعة", "غير مطابق للطلبية", "إرجاع السلعة", "إرجاع المنتوج", "استرجاع المال", "شراء عبر الإنترنت", "الشراء عبر الانترنت"],
    en: ["return an online purchase", "refund", "return a product", "return an item", "money back", "wrong item", "send back", "bought online", "online purchase", "buy online"],
    dz: ["نرجع السلعة", "نرجع سلعة", "يرجعلي دراهمي", "نرجعها", "nraja3 sel3a", "nrja3 sel3a", "nrja3", "nraja3", "شريتها من الانترنت", "شريت من الانترنت"],
    articles: { ecommerce: ["23", "22"] },
  }),
  t("shopping", "late-delivery", "Late delivery", "Retard de livraison", "تأخر التسليم", {
    fr: ["retard de livraison", "colis", "jamais arrivé", "pas livré", "commande en retard", "délais de livraison", "livraison en retard", "livraison"], ar: ["آجال التسليم", "تأخر التسليم", "تأخر التوصيل"], en: ["late delivery", "delivery late", "order late", "order arrived late", "arrived late", "delivery delay", "delivered late", "not delivered", "never arrived"], dz: ["التوصيل تأخر", "livraison"],
    articles: { ecommerce: ["22"] },
  }),
  t("shopping", "unsolicited", "Goods you did not order", "Produit non commandé", "سلعة لم تطلبها", {
    fr: ["produit non commandé", "non commandé", "pas commandé"], ar: ["لم يطلبه", "بدون طلبية", "لم أطلبها"], en: ["did not order", "unsolicited goods", "not ordered", "never ordered"],
    articles: { ecommerce: ["21"] },
  }),
  t("shopping", "withdrawal", "Changing your mind", "Droit de rétractation", "حق العدول", {
    fr: ["droit de rétractation", "rétractation", "se rétracter", "changer d’avis"], ar: ["العدول", "حق العدول"], en: ["withdrawal", "right of withdrawal", "change my mind", "changed my mind", "cooling off"],
    articles: { consommateur: ["19"] },
  }),
  t("shopping", "warranty", "Product warranty", "Garantie des produits", "ضمان المنتوج", {
    fr: ["garantie du produit", "garantie", "service après vente", "produit défectueux", "réparation gratuite", "produit en panne"], ar: ["ضمان المنتوج", "ضمان", "خدمة ما بعد البيع", "منتوج معيب"],
    en: ["warranty", "guarantee", "after sales service", "faulty product", "defective product", "broken product", "defective"], dz: ["la garantie", "الضمان", "خسرت", "تخسرت"],
    articles: { consommateur: ["13", "15", "14", "16"] },
  }),
  t("shopping", "hidden-defects", "Hidden defects", "Vices cachés", "العيوب الخفية", {
    fr: ["vices cachés", "vice caché", "garantie des vices", "défaut caché"], ar: ["العيوب الخفية", "عيب خفي", "ضمان العيب"], en: ["hidden defect", "hidden defects", "latent defect", "hidden problem"], dz: ["عيب مخبي", "فيها عيب", "فيه عيب"],
    articles: { civil: ["379", "380", "383", "376"] },
  }),
  t("shopping", "price-display", "Price display", "Affichage des prix", "الإعلام بالأسعار", {
    fr: ["affichage des prix", "prix affichés", "information sur les prix", "afficher les prix"], ar: ["الإعلام بالأسعار", "إعلام الزبائن بأسعار", "إشهار الأسعار", "الأسعار والتعريفات"], en: ["price display", "displayed price", "show prices", "price tag", "display prices"], dz: ["السومة"],
    articles: { pratiques: ["4", "5", "6", "31"] },
  }),
  t("shopping", "invoice", "Invoices and receipts", "Factures et reçus", "الفواتير", {
    fr: ["facture", "facturation", "reçu", "ticket de caisse"], ar: ["فاتورة", "الفوترة", "وصل صندوق"], en: ["invoice", "receipt"], dz: ["الفاكتورة", "la facture"],
    articles: { pratiques: ["10", "12", "33"] },
  }),
  t("shopping", "refusal-sale", "Refusal to sell", "Refus de vente", "رفض البيع", {
    fr: ["refus de vente", "refuser de vendre"], ar: ["رفض بيع", "رفض البيع"], en: ["refuse to sell", "refusal to sell"],
    articles: { pratiques: ["15"] },
  }),
  t("shopping", "tied-sale", "Tied sales", "Vente liée", "البيع المشروط", {
    fr: ["vente liée", "vente conditionnée", "subordonner la vente"], ar: ["اشتراط البيع", "البيع المشروط"], en: ["tied sale", "forced to buy"],
    articles: { pratiques: ["17", "16"] },
  }),
  t("shopping", "unfair-terms", "Unfair contract terms", "Clauses abusives", "الشروط التعسفية", {
    fr: ["clauses abusives", "clause abusive", "contrat d’adhésion"], ar: ["بنود تعسفية", "شروط تعسفية", "البنود والشروط التعسفية", "شروطا تعسفية"], en: ["unfair terms", "unfair clause", "abusive clause", "unfair contract terms", "abusive terms"],
    articles: { pratiques: ["29", "30"], civil: ["110"] },
  }),
  t("shopping", "misleading-ads", "Misleading advertising", "Publicité trompeuse", "الإشهار التضليلي", {
    fr: ["publicité trompeuse", "publicité illicite", "publicité mensongère"], ar: ["إشهار تضليلي", "إشهارا غير شرعي", "إشهار كاذب"], en: ["misleading advertising", "false advertising", "misleading ad"],
    articles: { pratiques: ["28"] },
  }),
  t("shopping", "labelling", "Labels and product information", "Étiquetage et information", "الوسم وإعلام المستهلك", {
    fr: ["étiquetage", "information du consommateur", "langue de l’étiquette"], ar: ["وسم", "إعلام المستهلك"], en: ["labelling", "labeling", "product information", "language of labels"],
    articles: { consommateur: ["17", "18"] },
  }),
  t("shopping", "product-safety", "Product safety", "Sécurité des produits", "أمن المنتوجات", {
    fr: ["sécurité des produits", "produits dangereux", "sécurité des aliments", "denrées alimentaires"], ar: ["أمن المنتوجات", "سلامة المواد الغذائية", "المواد الغذائية"], en: ["product safety", "unsafe product", "food safety", "dangerous product"],
    articles: { consommateur: ["9", "10", "4", "5"] },
  }),
  t("shopping", "consumer-associations", "Consumer associations", "Associations de consommateurs", "جمعيات حماية المستهلكين", {
    fr: ["association de protection des consommateurs", "association de consommateurs"], ar: ["جمعيات حماية المستهلكين", "جمعية حماية المستهلك"], en: ["consumer association", "consumer protection association"],
    articles: { consommateur: ["21", "22", "23"] },
  }),
  t("shopping", "online-shop", "Opening an online shop", "Ouvrir une boutique en ligne", "فتح متجر إلكتروني", {
    fr: ["boutique en ligne", "vendre en ligne", "inscription au registre du commerce", "registre du commerce", "activité de commerce électronique", "site e-commerce"],
    ar: ["التسجيل في السجل التجاري", "السجل التجاري", "متجر إلكتروني", "نشاط التجارة الإلكترونية", "البيع عبر الإنترنت"],
    en: ["online shop", "online store", "sell online", "selling online", "commercial register", "trade register", "register my business", "register a business", "e-commerce business"],
    dz: ["نبيع في الانترنت", "نبيع على الانترنت", "نحل حانوت في الانترنت", "nbi3 f internet", "nbi3 online"],
    articles: { ecommerce: ["8", "9"] },
  }),
  t("shopping", "online-offer", "What an online offer must show", "Mentions obligatoires d’une offre en ligne", "بيانات العرض الإلكتروني", {
    fr: ["offre commerciale électronique", "mentions obligatoires", "informations obligatoires"], ar: ["العرض التجاري الإلكتروني"], en: ["online offer", "website must show", "information on a website", "must a website show"],
    articles: { ecommerce: ["11", "10"] },
  }),
  t("shopping", "online-contract", "Online orders and contracts", "Commande et contrat en ligne", "الطلبية والعقد الإلكتروني", {
    fr: ["contrat électronique", "commande en ligne", "commande d’un produit"], ar: ["العقد الإلكتروني", "طلبية منتوج", "الطلبية"], en: ["online contract", "online order", "electronic contract"],
    articles: { ecommerce: ["12", "13"] },
  }),
  t("shopping", "banned-online", "What cannot be sold online", "Produits interdits en ligne", "ما يمنع بيعه عبر الإنترنت", {
    fr: ["produits interdits à la vente en ligne", "produits interdits", "jeux de hasard", "boissons alcoolisées", "tabac", "interdit de vendre en ligne"], ar: ["لعب القمار", "القمار", "المشروبات الكحولية والتبغ", "المشروبات الكحولية", "التبغ", "الخمر", "تمنع كل معاملة", "المنتجات الصيدلانية"],
    en: ["banned online", "prohibited online", "forbidden to sell online", "not allowed to sell online", "cannot be sold online", "illegal to sell online", "gambling", "alcohol", "tobacco"],
    articles: { ecommerce: ["3", "5"] },
    suppresses: ["online-shop", "online-returns"],
  }),
  t("shopping", "online-payment", "Online payment", "Paiement en ligne", "الدفع الإلكتروني", {
    fr: ["paiement électronique", "paiement à la livraison", "payer en ligne", "paiement en ligne"], ar: ["الدفع الإلكتروني", "الدفع عند التسليم", "دفع إلكتروني"], en: ["online payment", "cash on delivery", "electronic payment"],
    articles: { ecommerce: ["27", "28"] },
  }),
  t("shopping", "spam", "Marketing messages", "Prospection et publicité électronique", "الإشهار الإلكتروني", {
    fr: ["prospection directe", "publicité électronique", "spam", "messages publicitaires", "sms publicitaires"], ar: ["الإشهار الإلكتروني", "الاستبيان المباشر", "رسائل إشهارية"], en: ["spam", "email marketing", "marketing emails", "electronic advertising", "marketing messages"],
    articles: { ecommerce: ["31", "30", "32"] },
  }),
  t("shopping", "personal-data", "Personal data", "Données personnelles", "المعطيات الشخصية", {
    fr: ["données à caractère personnel", "données personnelles"], ar: ["المعطيات ذات الطابع الشخصي", "المعطيات الشخصية", "البيانات الشخصية"], en: ["personal data", "data protection", "=my data"],
    articles: { ecommerce: ["26"], constitution: ["47"] },
  }),

  /* --------------------------------------------------- Contracts and damage */
  t("contracts", "contract", "Contracts: how they are formed", "Contrat : formation", "العقد: كيف ينشأ", {
    fr: ["contrat", "convention", "formation du contrat"], ar: ["عقد", "انعقاد العقد", "اتفاق"], en: ["contract", "agreement", "verbal agreement", "oral agreement"],
    articles: { civil: ["54", "59", "60"] },
  }),
  t("contracts", "contract-binding", "Contracts are binding", "Force obligatoire du contrat", "العقد شريعة المتعاقدين", {
    fr: ["force obligatoire", "loi des parties", "exécution du contrat"], ar: ["شريعة المتعاقدين", "تنفيذ العقد"], en: ["binding contract", "perform the contract", "change a contract"],
    articles: { civil: ["106", "107"] },
  }),
  t("contracts", "contract-annul", "Cancelling a contract: error, fraud, duress", "Annulation : erreur, dol, violence", "إبطال العقد: الغلط والتدليس والإكراه", {
    fr: ["annulation du contrat", "annuler le contrat", "nullité du contrat", "contrat nul", "vice du consentement", "nullité"],
    ar: ["إبطال العقد", "بطلان العقد", "العقد باطل", "غلط جوهري"], en: ["cancel a contract", "void contract", "annul", "invalid contract", "duress"], dz: ["نبطل العقد"],
    articles: { civil: ["81", "86", "88", "103"] },
  }),
  t("contracts", "contract-fraud", "Fraud when signing a contract", "Dol (tromperie)", "التدليس في العقد", {
    fr: ["dol", "trompé", "tromperie", "escroqué", "manœuvres"], ar: ["تدليس", "حيل", "غش في العقد"], en: ["fraud", "tricked", "deceived", "lied to me", "misled"], dz: ["غشني", "غشوني", "تفرعن عليا", "ghachni"],
    articles: { civil: ["86", "87", "103"] },
  }),
  t("contracts", "contract-breach", "Breach of contract", "Inexécution du contrat", "عدم تنفيذ العقد", {
    fr: ["inexécution du contrat", "résolution du contrat", "résilier le contrat", "ne respecte pas le contrat"], ar: ["فسخ العقد", "عدم تنفيذ العقد", "لم يوف بالتزامه"], en: ["breach of contract", "terminate a contract", "break a contract", "respect the contract"], dz: ["نفسخ العقد"],
    articles: { civil: ["119", "120", "122", "123"] },
  }),
  t("contracts", "force-majeure", "Force majeure and unforeseen events", "Force majeure et imprévision", "القوة القاهرة والظروف الطارئة", {
    fr: ["force majeure", "cas fortuit", "événements exceptionnels", "imprévision"], ar: ["قوة قاهرة", "حادث مفاجئ", "حوادث استثنائية", "ظروف طارئة"], en: ["force majeure", "unforeseen event", "unforeseen circumstances", "act of god"],
    articles: { civil: ["107", "121", "127"] },
  }),
  t("contracts", "damages", "Compensation for damage", "Réparation du dommage", "التعويض عن الضرر", {
    fr: ["responsabilité civile", "réparation du dommage", "dommages-intérêts", "dommage", "préjudice", "indemnisation"], ar: ["تعويض", "المسؤولية المدنية", "ضرر"], en: ["compensation", "damages", "liability", "damage", "liable", "sue"], dz: ["يعوضني", "التعويض"],
    articles: { civil: ["124", "131", "132", "182"] },
  }),
  t("contracts", "moral-damage", "Moral damage", "Préjudice moral", "الضرر المعنوي", {
    fr: ["préjudice moral"], ar: ["الضرر المعنوي", "ضرر معنوي"], en: ["moral damage", "emotional distress"],
    articles: { civil: ["182-1"] },
  }),
  t("contracts", "liability-children", "Damage caused by a child", "Dommage causé par un mineur", "الضرر الذي يحدثه القاصر", {
    fr: ["responsabilité des parents", "dommage causé par un enfant", "dommage causé par un mineur"], ar: ["مسؤولية الوالدين", "الضرر الذي يحدثه القاصر", "الضرر الذي يحدثه الولد"], en: ["parents liable", "damage caused by a child", "damage by a minor", "child broke"],
    articles: { civil: ["134"] },
  }),
  t("contracts", "liability-animal", "Damage caused by an animal", "Dommage causé par un animal", "الضرر الذي يحدثه الحيوان", {
    fr: ["dommage causé par un animal", "animal", "chien", "chat"], ar: ["حيوان", "كلب", "الضرر الذي يحدثه الحيوان"], en: ["dog bite", "dog", "cat", "animal", "damage by an animal"],
    articles: { civil: ["139"] },
  }),
  t("contracts", "liability-product", "Damage from a defective product", "Responsabilité du producteur", "مسؤولية المنتج", {
    fr: ["responsabilité du producteur", "dommages dus à un défaut du produit"], ar: ["مسؤولية المنتج", "عيب في منتوجه"], en: ["product liability", "injured by a product", "harmed by a product"],
    articles: { civil: ["140-1", "140-2"] },
  }),
  t("contracts", "prescription", "Time limits to claim", "Délais de prescription", "آجال التقادم", {
    fr: ["prescription", "délai de prescription", "créance prescrite", "délai pour agir"], ar: ["تقادم", "مدة التقادم"], en: ["limitation period", "statute of limitations", "time barred", "prescription period", "time limit to sue"],
    articles: { civil: ["308", "309", "312", "133"] },
  }),
  t("contracts", "sale", "Contract of sale", "Contrat de vente", "عقد البيع", {
    fr: ["vente", "contrat de vente", "acte de vente"], ar: ["بيع", "عقد البيع"], en: ["sale", "contract of sale", "sales contract"], dz: ["نبيع", "نشري", "بعت", "شريت"],
    articles: { civil: ["351", "361", "364"] },
  }),
  t("contracts", "loan", "Loans between individuals", "Prêt entre particuliers", "القرض بين الأفراد", {
    fr: ["prêt", "prêt entre particuliers", "prêter de l’argent", "intérêts du prêt", "taux d’intérêt"], ar: ["قرض", "القرض بين الأفراد", "فائدة"], en: ["loan", "lend money", "lent money", "interest on a loan", "borrow money"], dz: ["سلفت", "سلف", "سلفتلو", "كريدي", "slaft"],
    articles: { civil: ["454", "456"] },
  }),
  t("contracts", "mandate", "Power of attorney", "Procuration (mandat)", "الوكالة", {
    fr: ["procuration", "mandat", "mandataire"], ar: ["وكالة", "الوكيل", "توكيل"], en: ["power of attorney", "proxy", "act on my behalf"], dz: ["بروكيراسيون", "procuration"],
    articles: { civil: ["571", "572", "574"] },
  }),
  t("contracts", "majority", "Age of majority", "Âge de la majorité", "سن الرشد", {
    fr: ["âge de la majorité", "majorité", "personne majeure", "majeur"], ar: ["سن الرشد", "بلغ سن الرشد"], en: ["age of majority", "legal adult", "adulthood", "legal age", "become an adult"],
    articles: { civil: ["40"] },
  }),
  t("contracts", "joint-ownership", "Joint ownership", "Indivision", "الملكية الشائعة", {
    fr: ["indivision", "bien indivis", "copropriétaire à l’indivis", "indivisaires"], ar: ["الشيوع", "المال الشائع", "الشركاء في الشيوع"], en: ["joint ownership", "jointly owned", "co-owner", "undivided property"],
    articles: { civil: ["713", "722", "714"] },
  }),
  t("contracts", "preemption", "Pre-emption (chefâa)", "Droit de préemption (chefâa)", "الشفعة", {
    fr: ["droit de préemption", "préemption", "chefâa", "chofâa"], ar: ["شفعة"], en: ["pre-emption", "preemption", "right of first refusal", "neighbour buy first"],
    articles: { civil: ["794", "795", "799"] },
  }),
  t("contracts", "mortgage", "Mortgage", "Hypothèque", "الرهن الرسمي", {
    fr: ["hypothèque"], ar: ["الرهن الرسمي", "رهن رسمي"], en: ["mortgage"],
    articles: { civil: ["882", "883", "884"] },
  }),

  /* --------------------------------------------------- Rights and freedoms */
  t("rights", "police-custody", "Police custody", "Garde à vue", "التوقيف للنظر", {
    fr: ["garde à vue", "gardée à vue", "gardé à vue"], ar: ["توقيف للنظر", "التوقيف للنظر", "يوقف للنظر"],
    en: ["police custody", "police hold", "held by police", "police detain", "detained", "police keep", "hold someone in custody", "police station"],
    dz: ["la garde a vue", "البوليس يحبسوني", "البوليس يشدوني", "شدوني البوليس", "chedouni"],
    articles: { constitution: ["45", "44", "46"] },
    suppresses: ["custody"],
  }),
  t("rights", "arrest", "Arrest and detention", "Arrestation et détention", "التوقيف والحبس المؤقت", {
    fr: ["arrestation", "détention provisoire", "détention arbitraire"], ar: ["الحبس المؤقت", "الاعتقال التعسفي", "يحتجز"], en: ["arrest", "arrested", "pre-trial detention", "arbitrary detention"],
    articles: { constitution: ["44", "46", "45"] },
  }),
  t("rights", "presumption", "Presumption of innocence", "Présomption d’innocence", "قرينة البراءة", {
    fr: ["présomption d’innocence", "présumée innocente"], ar: ["قرينة البراءة", "يعتبر بريئا", "بريئا"], en: ["presumption of innocence", "innocent until proven guilty", "presumed innocent"],
    articles: { constitution: ["41"] },
  }),
  t("rights", "legal-aid", "Legal aid", "Assistance judiciaire", "المساعدة القضائية", {
    fr: ["assistance judiciaire", "aide juridictionnelle", "avocat gratuit"], ar: ["المساعدة القضائية"], en: ["legal aid", "free lawyer", "afford a lawyer"], dz: ["محامي باطل"],
    articles: { constitution: ["42"] },
  }),
  t("rights", "home-search", "Searches of the home", "Perquisition du domicile", "تفتيش المسكن", {
    fr: ["perquisition", "inviolabilité du domicile", "fouille du domicile", "fouiller mon domicile"], ar: ["تفتيش", "حرمة المسكن"], en: ["search my home", "house search", "police search", "enter my home", "search warrant", "search my house", "enter my house"],
    dz: ["يدخلو للدار", "يفتشو الدار"],
    articles: { constitution: ["48"] },
  }),
  t("rights", "privacy", "Privacy and correspondence", "Vie privée et correspondance", "الحياة الخاصة والمراسلات", {
    fr: ["vie privée", "secret de la correspondance", "communications privées", "lire mes messages"], ar: ["الحياة الخاصة", "سرية المراسلات", "سرية مراسلاته"], en: ["privacy", "private life", "read my messages", "read my emails", "tap my phone"],
    articles: { constitution: ["47"] },
  }),
  t("rights", "movement", "Freedom of movement", "Liberté de circulation", "حرية التنقل", {
    fr: ["liberté de circulation", "quitter le territoire", "circuler librement", "interdiction de sortie du territoire", "lieu de sa résidence"], ar: ["حرية التنقل", "الخروج منه", "موطن إقامته", "المنع من السفر", "الدخول إلى التراب الوطني"],
    en: ["leave the country", "freedom of movement", "travel ban", "exit ban", "banned from travelling"],
    articles: { constitution: ["49"] },
  }),
  t("rights", "expression", "Freedom of expression and protest", "Liberté d’expression et de manifestation", "حرية التعبير والتظاهر", {
    fr: ["liberté d’expression", "liberté d’opinion", "liberté de réunion", "manifestation pacifique", "manifester", "manifestation"], ar: ["حرية التعبير", "حرية الرأي", "حريات الاجتماع", "التظاهر السلمي", "التظاهر"],
    en: ["freedom of expression", "free speech", "freedom of speech", "protest", "demonstration", "demonstrate"],
    articles: { constitution: ["52", "51"] },
  }),
  t("rights", "religion", "Freedom of worship", "Liberté de culte", "حرية العبادة", {
    fr: ["liberté de culte", "exercice des cultes", "religion"], ar: ["حرية ممارسة العبادات", "دين الدولة"], en: ["freedom of religion", "freedom of worship", "state religion", "religion"],
    articles: { constitution: ["51", "2"] },
  }),
  t("rights", "press", "Freedom of the press", "Liberté de la presse", "حرية الصحافة", {
    fr: ["liberté de la presse", "journaliste"], ar: ["حرية الصحافة", "صحفي"], en: ["freedom of the press", "press freedom", "journalist"],
    articles: { constitution: ["54"] },
  }),
  t("rights", "associations", "Creating an association", "Créer une association", "إنشاء جمعية", {
    fr: ["créer une association", "droit de créer des associations", "création d’une association"], ar: ["إنشاء الجمعيات", "إنشاء جمعية", "تأسيس جمعية"], en: ["create an association", "form an association", "set up an association", "start an association"],
    articles: { constitution: ["53"] },
  }),
  t("rights", "information", "Access to information", "Accès à l’information", "الوصول إلى المعلومات", {
    fr: ["accès à l’information", "documents administratifs", "obtention des informations"], ar: ["الوصول إلى المعلومات", "الحصول عليها وتداولها"], en: ["access to information", "freedom of information", "administrative documents"],
    articles: { constitution: ["55"] },
  }),
  t("rights", "vote", "Right to vote", "Droit de vote", "حق الانتخاب", {
    fr: ["droit de vote", "électeur", "voter"], ar: ["ناخب", "حق الانتخاب"], en: ["right to vote", "vote", "voting age", "voter"], dz: ["نفوطي", "nvoti"],
    articles: { constitution: ["56"] },
  }),
  t("rights", "property", "Private property and expropriation", "Propriété privée et expropriation", "الملكية الخاصة ونزع الملكية", {
    fr: ["propriété privée", "expropriation"], ar: ["الملكية الخاصة", "نزع الملكية"], en: ["private property", "expropriation", "expropriate", "take my land"],
    articles: { constitution: ["60"], civil: ["677"] },
  }),
  t("rights", "equality", "Equality and discrimination", "Égalité et discrimination", "المساواة وعدم التمييز", {
    fr: ["égalité devant la loi", "discrimination", "égaux devant la loi"], ar: ["سواسية أمام القانون", "تمييز"], en: ["equality before the law", "discrimination", "equal before the law"],
    articles: { constitution: ["37", "35"] },
  }),
  t("rights", "women", "Protection of women", "Protection de la femme", "حماية المرأة", {
    fr: ["violence contre les femmes", "protection de la femme", "droits de la femme", "parité"], ar: ["العنف ضد المرأة", "حماية المرأة", "حقوق المرأة", "المناصفة"], en: ["violence against women", "women’s rights", "protection of women", "domestic violence"],
    articles: { constitution: ["40", "68", "59"] },
  }),
  t("rights", "education", "Right to education", "Droit à l’éducation", "الحق في التعليم", {
    fr: ["droit à l’éducation", "enseignement gratuit", "enseignement public", "école gratuite"], ar: ["الحق في التربية والتعليم", "التعليم العمومي", "مجانية التعليم"], en: ["right to education", "free education", "school free", "public education"],
    articles: { constitution: ["65"] },
  }),
  t("rights", "health-housing", "Health, water and housing", "Santé, eau et logement", "الصحة والماء والسكن", {
    fr: ["droit au logement", "soins de santé", "eau potable"], ar: ["الحصول على سكن", "الرعاية الصحية", "ماء الشرب"], en: ["right to housing", "healthcare", "drinking water", "right to health"],
    articles: { constitution: ["63"] },
  }),
  t("rights", "strike", "Right to strike", "Droit de grève", "حق الإضراب", {
    fr: ["droit de grève", "grève"], ar: ["حق الإضراب", "إضراب"], en: ["right to strike", "strike"], dz: ["lagrave", "la grève", "نديرو اضراب"],
    articles: { constitution: ["70"], travail: ["5"] },
  }),
  t("rights", "union", "Trade unions", "Droit syndical", "الحق النقابي", {
    fr: ["droit syndical", "syndicat"], ar: ["الحق النقابي", "نقابة"], en: ["trade union", "join a union", "union"], dz: ["سانديكا"],
    articles: { constitution: ["69"], travail: ["5"] },
  }),
  t("rights", "petition", "Petitions to the administration", "Requêtes à l’administration", "العرائض إلى الإدارة", {
    fr: ["pétition", "requête à l’administration", "pétitions à l’administration"], ar: ["ملتمسات", "عرائض", "شكوى ضد الإدارة"], en: ["petition", "complaint to the administration", "complain to the administration"],
    articles: { constitution: ["77"] },
  }),
  t("rights", "taxes", "Taxes", "Impôts", "الضرائب", {
    fr: ["impôt", "impôts", "évasion fiscale", "taxe"], ar: ["ضريبة", "الضرائب"], en: ["tax", "taxes"], dz: ["الضرايب", "ضرايب"],
    articles: { constitution: ["82"] },
  }),
  t("rights", "president", "The President: eligibility and term", "Président : éligibilité et mandat", "رئيس الجمهورية: الترشح والعهدة", {
    fr: ["élection présidentielle", "candidat à la présidence", "éligible à la Présidence", "mandat présidentiel", "devenir président"], ar: ["المترشح لرئاسة الجمهورية", "يترشح لرئاسة الجمهورية", "الترشح للرئاسة", "العهدة الرئاسية"],
    en: ["president of algeria", "run for president", "presidential candidate", "presidential term", "become president", "presidential election"],
    articles: { constitution: ["87", "88", "85"] },
  }),
  t("rights", "languages", "National and official languages", "Langues nationales et officielles", "اللغات الوطنية والرسمية", {
    fr: ["langue officielle", "langue nationale", "tamazight", "langues officielles"], ar: ["اللغة الرسمية", "اللغات الرسمية", "اللغة الوطنية", "تمازيغت", "الأمازيغية"], en: ["official language", "official languages", "national language", "tamazight", "berber"],
    articles: { constitution: ["3", "4"] },
  }),
];

export const TOPIC_BY_ID = new Map(TOPICS.map((topic) => [topic.id, topic]));

/** Neighbouring topics, offered as next questions. */
export function relatedTopics(ids: string[], count = 3): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const index = TOPICS.findIndex((topic) => topic.id === id);
    if (index < 0) continue;
    const group = TOPICS[index].group;
    for (const offset of [1, -1, 2, -2, 3, -3]) {
      const near = TOPICS[index + offset];
      if (near && near.group === group && !ids.includes(near.id) && !out.includes(near.id)) out.push(near.id);
    }
  }
  return out.slice(0, count);
}
