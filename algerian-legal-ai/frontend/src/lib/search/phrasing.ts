/**
 * How people actually put it. The topic list holds the legal terms; this file
 * holds the everyday wording that leads to them: "le patron ne me paie pas",
 * "الكاري ما بغاش يخرج", "the seller hid a defect".
 *
 * Only used to understand questions. Extend it freely: each line is a hint, and
 * a wrong one costs little.
 */
export interface Phrasing {
  fr?: string[];
  ar?: string[];
  en?: string[];
  dz?: string[];
}

export const EVERYDAY: Record<string, Phrasing> = {
  /* Family */
  marriage: {
    fr: ["papiers pour se marier", "dossier de mariage", "mariage civil", "se marier civilement"],
    ar: ["إبرام عقد الزواج", "الزواج المدني", "وثائق الزواج"],
    en: ["documents to get married", "requirements to marry", "wedding contract", "civil marriage"],
    dz: ["العقد المدني", "نعقد في لامري", "papiers mariage"],
  },
  "marriage-age": {
    fr: ["marier à 16 ans", "marier à 17 ans", "mineure se marier", "mariage mineur", "mariage mineure", "âge fille marie"],
    ar: ["زواج القاصر", "تزويج القاصر", "زواج القاصرات", "العمر القانوني للزواج"],
    en: ["marry at 16", "marry at 17", "child marriage", "underage marriage", "minor marry", "too young to marry"],
    dz: ["تتزوج صغيرة", "نتزوج صغيرة"],
  },
  "premarital-certificate": {
    fr: ["analyses avant le mariage", "bilan prénuptial", "analyses mariage"], ar: ["تحاليل قبل الزواج", "تحاليل الزواج"],
    en: ["blood test before marriage", "health check before marriage"], dz: ["التحاليل تاع الزواج", "analyses mariage"],
  },
  dowry: { fr: ["rendre la dot", "remboursement de la dot"], ar: ["استرجاع المهر", "رد الصداق"], en: ["return the dowry", "give back dowry"], dz: ["نرجع المهر", "ترجعلي المهر"] },
  polygamy: {
    fr: ["se remarier sans accord", "accord de la première épouse", "prendre une deuxième femme"], ar: ["الزواج بثانية", "موافقة الزوجة الأولى", "الزواج مرة ثانية"],
    en: ["marry again without my consent", "take a second wife", "first wife consent"], dz: ["يتزوج عليا", "تزوج عليا", "زواج ثاني"],
  },
  engagement: { fr: ["rompre les fiançailles", "cadeaux de fiançailles"], ar: ["فسخ الخطوبة", "هدايا الخطوبة"], en: ["break off engagement", "engagement gifts", "engagement ring"], dz: ["فسخنا الخطوبة", "هدايا الخطوبة"] },
  "foreign-marriage": { fr: ["épouser un français", "conjoint étranger"], ar: ["الزواج من أجنبي", "زوج أجنبي", "الزواج من أجنبية"], en: ["marry a french", "marry someone from another country"], dz: ["نتزوج بقاوري", "قاورية", "قاوري"] },
  divorce: {
    fr: ["se séparer", "procédure de divorce", "quitter mon mari", "quitter ma femme", "séparation"], ar: ["إجراءات الطلاق", "دعوى طلاق", "الانفصال"],
    en: ["divorce procedure", "leave my husband", "leave my wife", "separate from my husband", "separate from my wife", "split up"], dz: ["كيفاش نطلق", "نتفارق"],
  },
  "divorce-wife": {
    fr: ["mari me frappe", "mari violent", "mari absent", "mari parti", "mari ne donne pas d’argent", "mari a quitté la maison"], ar: ["زوجي يضربني", "هجر الزوج", "غياب الزوج", "زوجي لا ينفق"],
    en: ["husband left", "husband hits me", "husband beats", "husband abandoned", "husband violent", "husband disappeared"], dz: ["راجلي يضربني", "راجلي هرب", "راجلي خلاني", "راجلي راح"],
  },
  khol: { fr: ["divorcer sans l’accord", "divorce sans accord du mari"], ar: ["الطلاق دون موافقة الزوج", "طلاق بدون موافقة"], en: ["divorce without consent", "divorce without his agreement", "husband refuses divorce"], dz: ["نطلق بلا موافقة", "ما بغاش يطلقني"] },
  reconciliation: { fr: ["durée du divorce", "divorce combien de temps"], ar: ["مدة إجراءات الطلاق", "كم يدوم الطلاق"], en: ["how long does divorce take", "divorce take"], dz: ["شحال يطول الطلاق"] },
  idda: { fr: ["se remarier après le divorce", "délai pour se remarier", "délai de viduité"], ar: ["الزواج بعد الطلاق"], en: ["remarry after divorce", "how long before remarrying"], dz: ["العدة تاع المطلقة"] },
  nafaqa: {
    fr: ["mari ne paie pas", "pension après divorce", "refuse de payer la pension", "refuse de payer nafaqa"], ar: ["عدم دفع النفقة", "لا يدفع النفقة", "مبلغ النفقة"],
    en: ["stopped sending money", "husband does not support me", "husband not giving money", "pay alimony"], dz: ["ما يخلصش النفقة", "ما يعطينيش المصروف", "ما يصرفش", "يصرف عليا"],
  },
  custody: {
    fr: ["qui garde les enfants", "garder les enfants", "enfants après divorce", "avoir les enfants"], ar: ["من يأخذ الأولاد", "الأولاد بعد الطلاق", "الأطفال بعد الطلاق"],
    en: ["kids after divorce", "children after divorce", "keeps the kids", "custody of my son", "custody of my daughter"], dz: ["شكون ياخذ الولاد", "الولاد لمن", "الولاد بعد الطلاق"],
  },
  "custody-home": { fr: ["qui garde la maison", "maison après le divorce", "rester dans la maison"], ar: ["البيت بعد الطلاق", "السكن للمطلقة"], en: ["keep the house", "stay in the house", "stay in our house"], dz: ["شكون تبقالو الدار"] },
  visitation: { fr: ["voir mes enfants", "voir ma fille", "voir mon fils", "empêche de voir mes enfants"], ar: ["رؤية الأولاد", "رؤية أولادي", "رؤية أبنائي"], en: ["see my kids", "see my daughter", "see my son", "let me see my", "not letting me see my children"], dz: ["ما خلاتنيش نشوف ولادي"] },

  /* Inheritance */
  inheritance: {
    fr: ["partage de l’héritage", "partager la succession", "qui hérite", "père est décédé", "mère est décédée"], ar: ["تقسيم التركة", "تقسيم الميراث", "من يرث", "توزيع الميراث"],
    en: ["divide the estate", "split the inheritance", "who inherits", "my father died", "my mother died", "share of the inheritance"], dz: ["يتقسم الورث", "نقسمو الورث", "نتقاسمو", "بابا مات", "مات وخلى"],
  },
  "share-wife": { fr: ["touche sa femme", "mari est mort", "mari est décédé", "mari meurt", "veuve", "conjoint survivant", "ma mère hérite", "seconde épouse hérite"], ar: ["أرملة", "توفي زوجي", "مات زوجي"], en: ["husband died", "husband dies", "widow", "surviving wife", "wife inherits", "second wife inherit"], dz: ["راجلي مات", "مرت بابا", "خلى مرتو", "مرتو تورث", "وخلى مرتو"] },
  "share-daughter": { fr: ["filles et garçons", "sœur hérite", "fils et filles", "frères et sœurs héritage"], ar: ["للذكر مثل حظ الأنثيين", "البنات والذكور"], en: ["sons and daughters", "daughters get half", "sister inherit", "brothers and sisters inherit"], dz: ["البنات والذكور", "ختي تورث"] },
  grandchildren: { fr: ["hériter de son grand-père", "petit-fils hérite", "hériter grand-père"], ar: ["يرث من جده", "أبناء الابن المتوفى"], en: ["inherit from grandfather", "inherit from my grandfather", "grandchild inherit"], dz: ["يورث جدو", "نورث جدي"] },
  will: { fr: ["léguer à une association", "rédiger un testament", "déshériter", "quotité disponible"], ar: ["كتابة وصية", "حد الوصية"], en: ["leave to charity", "give to charity", "write a will", "make a will", "disinherit"], dz: ["نكتب وصية", "نوصي"] },
  gift: { fr: ["donner ma maison", "donner un appartement", "donner un terrain"], ar: ["أهب داري", "التبرع بمنزل"], en: ["give a house to", "give my flat to", "give land to"], dz: ["نعطي الدار لولدي", "نكتبلو الدار"] },
  "estate-debts": { fr: ["père a laissé des dettes", "payer les dettes de mon père"], ar: ["ديون الأب", "سداد ديون الميت"], en: ["father left debts", "debts after death", "pay my father’s debts"], dz: ["بابا مات وعندو ديون", "ديون بابا"] },

  /* Nationality */
  "nationality-birth": {
    fr: ["enfant est-il algérien", "transmettre la nationalité", "enfant de mère algérienne", "suis-je algérien"], ar: ["جنسية الأولاد", "نقل الجنسية للأولاد", "جنسية ابني"],
    en: ["child born abroad", "pass nationality to my child", "is my child algerian", "is my son algerian", "am i algerian"], dz: ["ولدي زاد في فرنسا", "ولادي زادو في الخارج", "زاد في الخارج"],
  },
  "nationality-loss": { fr: ["perdre ma nationalité", "abandonner la nationalité", "ne plus être algérien"], ar: ["أفقد الجنسية", "أفقد جنسيتي", "التنازل عن الجنسية", "أتخلى عن الجنسية"], en: ["lose algerian nationality", "giving up algerian nationality", "stop being algerian"], dz: ["نخسر الجنسية"] },
  naturalisation: { fr: ["devenir algérien", "demander la nationalité algérienne", "étranger nationalité"], ar: ["طلب الجنسية الجزائرية", "أصبح جزائريا"], en: ["how to become algerian", "foreigner get nationality"], dz: ["ندي الجنسية الجزائرية"] },

  /* Work */
  "working-hours": {
    fr: ["heures par jour", "journée de travail", "maximum d’heures", "travailler combien d’heures"], ar: ["ساعات العمل في اليوم", "أقصى مدة عمل", "كم ساعة عمل"],
    en: ["hours per day", "hours a day", "maximum hours", "long is a working day", "12 hours a day"], dz: ["sa3a f simana", "sa3a khedma", "sa3a nekhdem", "ساعة في النهار", "شحال من ساعة"],
  },
  break: { fr: ["pause journée", "temps de repos dans la journée"], ar: ["وقت الراحة أثناء العمل", "استراحة الغداء"], en: ["break during work", "lunch hour"], dz: ["la pause"] },
  overtime: { fr: ["heures en plus", "imposer heures supplémentaires"], ar: ["العمل الإضافي", "ساعات زائدة", "ساعات عمل إضافية"], en: ["work extra hours", "forced overtime", "refuse overtime", "stay late at work"], dz: ["نخدم زيادة", "السوايع الزيادة"] },
  "weekly-rest": { fr: ["travailler le week-end", "travailler le samedi", "jour de congé par semaine"], ar: ["العمل في عطلة نهاية الأسبوع", "يوم راحة"], en: ["work on saturday", "work on weekends", "seven days a week"], dz: ["نخدم الويكاند", "نخدم السبت"] },
  "annual-leave": {
    fr: ["partir en vacances", "poser des congés", "refuser mes congés", "congés non pris"], ar: ["أيام العطلة", "رفض العطلة", "أيام عطلة"],
    en: ["vacation days", "time off", "refuse my leave", "unused leave", "extra leave", "take leave"], dz: ["نخرج كونجي", "رفضلي الكونجي"],
  },
  "sick-leave": { fr: ["tomber malade", "malade pendant", "suis malade"], ar: ["مرضت", "مرضت أثناء العطلة", "وأنا مريض"], en: ["fell sick", "fell ill", "got sick", "sick during holidays"], dz: ["مرضت", "وأنا مريض", "راني مريض"] },
  maternity: { fr: ["accouchement", "attends un bébé", "licenciée enceinte", "congé bébé"], ar: ["إجازة الولادة", "الوضع والحمل"], en: ["having a baby", "give birth", "expecting a baby"], dz: ["كونجي الزيادة", "حامل"] },
  "family-leave": { fr: ["jours pour mariage", "jours pour décès", "congé pour décès", "naissance de mon enfant", "femme vient d’accoucher", "femme a accouché", "jours naissance", "devenir père"], ar: ["عطلة الزواج", "عطلة الوفاة", "عطلة الختان"], en: ["days off for my wedding", "days off for a funeral", "funeral leave", "father died work", "my wife had a baby", "wife gave birth", "became a father"], dz: ["كونجي الزواج", "كونجي الموت"] },
  "employment-contract": {
    fr: ["sans contrat écrit", "sans contrat", "travail au noir", "pas de contrat", "prouver que je travaille"], ar: ["العمل بدون عقد", "بدون عقد عمل", "إثبات علاقة العمل"],
    en: ["no contract", "without a written contract", "prove i work", "undeclared work", "never signed a contract"], dz: ["ما عنديش كونترا", "بلا كونترا", "خدام نوار", "khdam noir"],
  },
  "fixed-term": { fr: ["renouveler mon contrat", "renouvellement du contrat", "CDD en CDI"], ar: ["تجديد عقد العمل", "تجديد العقد"], en: ["renew my contract", "contract renewed", "contract become permanent"], dz: ["يجددولي الكونترا", "cdi"] },
  "trial-period": { fr: ["licencié pendant essai", "fin de l’essai"], ar: ["فترة تجريبية"], en: ["fired during probation", "fired during trial"], dz: ["l’essai"] },
  "minimum-age": { fr: ["travailler à 15 ans", "travailler à 14 ans", "faire travailler un enfant"], ar: ["العمل في سن 15", "عمل القاصر"], en: ["work at 15", "work at 14", "teenager work", "hire a minor", "hired at 15", "hired at 16", "be hired at"], dz: ["يخدم صغير"] },
  dismissal: {
    fr: ["mis à la porte", "renvoyé", "viré", "procédure de licenciement", "patron veut me licencier"], ar: ["إجراءات التسريح", "فصلت من العمل", "فصلني من العمل"],
    en: ["dismissed", "let go", "boss fire", "employer fire", "kicked out of work", "dismissal procedure"], dz: ["خرجوني من الخدمة", "يخرجني من الخدمة", "وقفني من الخدمة", "وقفوني"],
  },
  "unfair-dismissal": {
    fr: ["licencié injustement", "licencié sans procédure", "contester mon licenciement", "renvoyé sans raison"], ar: ["فصل بدون سبب", "طرد بدون سبب", "الطعن في التسريح", "فصلت بدون سبب"],
    en: ["dismissed without procedure", "dismissed without proper procedure", "challenge my dismissal", "dismissed unfairly", "fired without warning"], dz: ["ظلموني في الخدمة", "خرجوني بلا سبة"],
  },
  resignation: { fr: ["quitter mon travail", "quitter mon emploi", "partir de mon travail"], ar: ["ترك العمل", "مغادرة العمل"], en: ["quitting", "leaving my job"], dz: ["نخلي الخدمة", "نبطل الخدمة"] },
  redundancy: { fr: ["entreprise ferme", "suppression de poste", "suppression d’emplois"], ar: ["غلق المؤسسة", "تسريح العمال"], en: ["company closing", "job cuts", "cut jobs"], dz: ["الشركة تغلق"] },
  "work-certificate": { fr: ["refuse de me donner un certificat"], ar: ["رفض منحي شهادة عمل"], en: ["reference letter", "refuses to give me a certificate"], dz: ["ما عطانيش شهادة"] },
  "unpaid-wages": {
    fr: ["patron ne me paie pas", "employeur ne me paie pas", "pas reçu mon salaire", "salaire en retard", "refuse de me payer"], ar: ["لم أتقاض أجري", "لم أتلق راتبي", "لا يدفع راتبي", "تأخر الراتب"],
    en: ["boss refuses to pay", "employer refuses to pay", "received my salary", "wages not paid", "paid late", "owes me wages", "employer not paid"], dz: ["ما يخلصنيش", "ما بغاش يخلصني", "الشهرية تاخرت"],
  },
  "minimum-wage": { fr: ["payé moins que le SMIG", "salaire inférieur au SNMG"], ar: ["أقل من الأجر الأدنى"], en: ["paid less than minimum", "lowest salary allowed"], dz: ["قل من السميق"] },

  "equal-pay": { fr: ["payée moins qu’un homme", "femme payée moins"], ar: ["أجر المرأة أقل"], en: ["paid less than men", "pay because woman", "paid less because i am a woman", "women paid less"], dz: ["يخلصو المرا قل"] },

  /* Renting */
  lease: { fr: ["bail verbal", "louer sans contrat", "sans contrat de location"], ar: ["كراء بدون عقد", "إيجار بدون عقد", "عقد كراء"], en: ["rent without a contract", "lease in writing", "verbal lease", "no lease"], dz: ["نكري بلا عقد", "كاري بلا كونترا", "كاري بلا عقد"] },
  "lease-end": {
    fr: ["partir avant la fin du bail", "quitter l’appartement avant", "mettre dehors", "faire partir le locataire", "locataire refuse de partir", "préavis locataire"], ar: ["مغادرة المسكن قبل", "إخراج المستأجر", "المستأجر يرفض الخروج", "إنهاء عقد الإيجار"],
    en: ["leave before the lease", "leave my flat before", "leave the apartment early", "lease is over", "break the lease", "move out early", "end my lease", "tenant refuses to leave", "throw me out", "kick me out"],
    dz: ["نخرج قبل ما يكمل العقد", "الكاري ما بغاش يخرج", "يخرجني", "حاب يخرجني"],
  },
  rent: { fr: ["augmenter le loyer", "locataire ne paie pas", "retard de loyer"], ar: ["رفع الإيجار", "المستأجر لا يدفع", "زيادة الإيجار"], en: ["raise the rent", "raise my rent", "tenant does not pay", "tenant stopped paying"], dz: ["زادلي في الكرا", "الكاري ما يخلصش", "يزيد في الكرا"] },
  "lease-repairs": {
    fr: ["fuite d’eau", "toiture", "robinet", "humidité", "chauffage", "plomberie", "chauffage en panne", "propriétaire refuse de réparer", "qui répare", "chauffe-eau"], ar: ["تسرب المياه", "إصلاح السقف", "من يصلح", "المالك يرفض إصلاح"],
    en: ["leaking", "roof", "landlord refuses to fix", "broken heating", "tap", "toilet", "heating", "mould", "damp", "who fixes", "flat is broken", "who repairs", "plumbing", "boiler", "landlord fix"], dz: ["شكون يصلح", "الما يقطر", "السقف", "ما بغاش يصلح"],
  },
  "lease-sale": { fr: ["maison vendue", "propriétaire veut vendre", "acheteur veut que je parte"], ar: ["باع المالك", "المالك يبيع", "المالك يريد بيع"], en: ["landlord wants to sell", "house was sold", "new landlord", "building was sold"], dz: ["مول الدار حاب يبيع", "حاب يبيع الدار", "الدار تباعت"] },
  sublet: { fr: ["louer à quelqu’un d’autre", "louer une chambre de mon appartement", "airbnb"], ar: ["يؤجر من الباطن", "تأجير من الباطن", "من الباطن", "الباطن"], en: ["rent out my room", "airbnb", "rent it to someone else"], dz: ["نكريها لواحد اخر"] },
  deposit: { fr: ["rendre la caution", "récupérer ma caution", "caution non rendue"], ar: ["استرجاع الضمان", "مبلغ الضمان"], en: ["get my deposit back", "return my deposit", "keep my deposit"], dz: ["يرجعلي لاكوسيون"] },

  /* Buying and selling */
  "online-returns": {
    fr: ["produit cassé", "site refuse de rembourser", "mauvais produit", "colis endommagé", "renvoyer un article", "échanger un article", "reçu cassé", "arrivée cassée", "arrivé cassé", "commande cassée", "commande incomplète"], ar: ["وصلني منتوج مكسور", "منتوج مختلف", "استبدال المنتوج", "وصلت السلعة مكسورة"],
    en: ["damaged parcel", "arrived broken", "arrived damaged", "refuses to refund", "received the wrong", "exchange an item", "return my order"], dz: ["وصلتني مكسرة", "سلعة مكسرة", "ما بغاش يرجعلي دراهمي", "ماشي كيما طلبتها"],
  },
  unsolicited: { fr: ["jamais commandé", "rien commandé"], ar: ["لم أطلب هذه السلعة", "لم أطلب"], en: ["never ordered", "something i did not order"], dz: ["ما طلبتهاش", "ما كومونديتش"] },
  withdrawal: { fr: ["rendre un produit au magasin", "rendre un article", "regrette mon achat"], ar: ["إرجاع السلعة للمحل", "غيرت رأيي"], en: ["return something to a shop", "take it back to the shop", "regret buying"], dz: ["نرجعها للحانوت", "بدلت رايي"] },
  warranty: { fr: ["téléphone en panne", "tombé en panne", "ne marche plus", "ne fonctionne plus", "machine en panne"], ar: ["تعطل", "تعطل الهاتف", "الجهاز معطل", "منتوج معطل", "لا يعمل"], en: ["stopped working", "phone broke", "broke down", "does not work", "fridge", "washing machine"], dz: ["تعطل", "ما تمشيش", "التلفون خسر", "خسر"] },
  "hidden-defects": { fr: ["fissures", "défauts cachés", "cachées", "voiture d’occasion", "vendeur a caché", "caché un défaut", "défaut voiture"], ar: ["سيارة مستعملة", "البائع أخفى", "أخفى العيب"], en: ["used car", "second hand car", "seller hid", "found a defect", "defect seller", "seller lied about"], dz: ["طوموبيل فيها عيب", "سيارة فيها عيب", "باعلي طوموبيل"] },
  "price-display": { fr: ["prix différent à la caisse", "pas de prix affiché", "prix pas affiché"], ar: ["سعر مختلف", "لم يعلن السعر", "السعر غير معلن"], en: ["different price at checkout", "no price shown", "price not shown", "hidden price"], dz: ["السومة تبدلت", "ما كاتبش السومة"] },
  invoice: { fr: ["sans facture", "refuse facture", "ticket", "donner un ticket", "refuse ticket"], ar: ["بدون فاتورة", "يرفض إعطائي فاتورة"], en: ["no receipt", "refuses receipt", "give me an invoice", "ask for a receipt"], dz: ["ما عطانيش فاكتورة", "بلا فاكتورة"] },
  "refusal-sale": { fr: ["refuse de me vendre", "commerçant refuse"], ar: ["يرفض أن يبيعني", "التاجر يرفض"], en: ["refuses to sell me", "shop refuse to sell"], dz: ["ما بغاش يبيعلي"] },
  "tied-sale": { fr: ["obliger à acheter", "acheter deux produits", "acheter un autre produit", "imposer un achat", "vente forcée"], ar: ["إجباري على شراء", "يجبرني على شراء", "شراء منتوج آخر"], en: ["make me buy", "buy two products", "force me to buy", "buy something else"], dz: ["يلزمني نشري", "لازم تشري معاها"] },
  "misleading-ads": { fr: ["fausse publicité", "publicité mensongère"], ar: ["إعلان كاذب", "إشهار كاذب"], en: ["fake advertising", "advert lied", "false claims in an advert"], dz: ["publicité كاذبة"] },
  spam: { fr: ["SMS publicité", "publicité par SMS", "messages de publicité", "pub par sms"], ar: ["رسائل إشهارية", "رسائل إعلانية"], en: ["advertising sms", "promotional sms", "promotional messages", "unwanted ads", "advertising messages", "ads on my phone"], dz: ["messages pub", "sms pub"] },
  "product-safety": { fr: ["produit périmé", "intoxication alimentaire", "périmé"], ar: ["منتهي الصلاحية", "تسمم غذائي"], en: ["expired food", "expired product", "food poisoning"], dz: ["سلعة فاسدة", "بيريمي"] },

  "banned-online": { fr: ["médicaments en ligne", "médicament", "médicaments"], ar: ["أدوية عبر الإنترنت", "الأدوية"], en: ["medicine online", "medicine", "medicines", "drugs online"], dz: ["الدوا في الانترنت"] },
  "online-shop": { fr: ["vendre sur instagram", "vendre sur facebook"], ar: ["البيع على فيسبوك", "البيع على انستغرام"], en: ["sell on instagram", "sell on facebook"], dz: ["نبيع في الفيسبوك"] },

  /* Contracts and damage */
  damages: { fr: ["rentré dans ma voiture", "accident de voiture", "se faire indemniser", "demander réparation", "voisin a abîmé", "abîmé ma voiture", "accident"], ar: ["المطالبة بالتعويض", "أضر بي", "حادث"], en: ["crashed into", "crashed my car", "hit my car", "claim money", "claim damages", "damaged my", "accident", "compensated", "hurt by"], dz: ["كسرلي", "خسرلي", "accident"] },
  "liability-children": { fr: ["fils a cassé", "enfant a cassé", "fille a cassé", "enfant casse"], ar: ["ابني كسر", "كسر ابني", "طفل كسر"], en: ["son broke", "child broke", "child damaged", "kid broke", "daughter broke"], dz: ["ولدي كسر"] },
  "liability-animal": { fr: ["mordu par un chien", "mordu"], ar: ["عضني كلب", "عضة كلب"], en: ["bitten by a dog", "bitten"], dz: ["عضني الكلب", "الكلب"] },
  prescription: { fr: ["temps pour réclamer", "délai pour réclamer", "trop tard pour réclamer", "délai pour porter plainte"], ar: ["أجل المطالبة", "مدة رفع الدعوى"], en: ["too late to claim", "how long to claim", "how long to sue", "time to claim"], dz: ["فات الوقت باش"] },
  loan: { fr: ["ami me doit de l’argent", "me doit de l’argent", "reconnaissance de dette", "ne me rembourse pas"], ar: ["لم يرد المال", "اعتراف بدين", "أقرضت"], en: ["friend owes me", "owes me money", "not paying me back", "lent a friend"], dz: ["نسالو دراهم", "ما رجعليش دراهمي", "سلفت لصاحبي"] },
  mandate: { fr: ["vendre au nom de", "signer à ma place", "représenter"], ar: ["التوقيع نيابة عني", "ينوب عني"], en: ["sign for me", "sell on my behalf", "represent me"], dz: ["يسيني في بلاصتي", "وكالة لخويا"] },
  "joint-ownership": { fr: ["vendre ma part", "sortir de l’indivision", "maison héritée frères"], ar: ["بيع حصتي", "تقسيم العقار", "عقار مشترك"], en: ["sell my share", "siblings own a house", "own a house together", "divide a house"], dz: ["نبيع حقي", "الدار مشتركة", "الدار بيناتنا"] },
  "contract-fraud": { fr: ["arnaqué", "arnaque", "m’a menti"], ar: ["احتيال", "خدعني"], en: ["scammed", "cheated", "scam"], dz: ["نصب عليا", "تفرعن عليا"] },
  majority: { fr: ["majeur à quel âge"], ar: ["بالغا قانونيا"], en: ["adult at what age", "when am i an adult"], dz: ["majeur"] },

  /* Rights */
  "police-custody": { fr: ["police peut me garder", "commissariat", "retenu par la police"], ar: ["مدة الاحتجاز", "تحتجزني الشرطة", "الحجز لدى الشرطة"], en: ["keep me at the police station", "police keep me", "police detain me", "locked up by police"], dz: ["الكوميسارية", "يشدوني البوليس"] },
  arrest: { fr: ["arrêté par la police", "droits arrestation"], ar: ["حقوق الموقوف", "القبض علي", "ألقي القبض", "اعتقلتني", "أوقفتني الشرطة", "اعتقلتني الشرطة"], en: ["rights when arrested", "police arrest", "wrongly arrested", "jailed by mistake"], dz: ["شدوني"] },
  "home-search": { fr: ["police entrer chez moi", "fouiller ma maison", "police chez moi"], ar: ["تفتيش منزلي", "تفتيش البيت", "دخول المنزل", "الشرطة المنزل"], en: ["police come into my house", "police enter", "police in my home"], dz: ["البوليس يدخل للدار", "البوليس دخلو"] },
  movement: { fr: ["interdiction de voyager", "interdit de quitter"], ar: ["ممنوع من السفر", "منع السفر"], en: ["stop me leaving the country", "not allowed to travel", "forbidden to leave"], dz: ["ممنوع من السفر", "ما خلاونيش نسافر"] },
  expression: { fr: ["critiquer le gouvernement", "publication facebook", "organiser une manifestation"], ar: ["انتقاد الحكومة", "تنظيم مسيرة"], en: ["criticise the government", "criticize the government", "organise a protest", "facebook post"], dz: ["نهدر على الحكومة", "نديرو مسيرة"] },
  strike: { fr: ["faire grève", "licencié pour grève"], ar: ["المشاركة في إضراب"], en: ["go on strike", "fired for striking"], dz: ["نديرو الاضراب", "nediro grève"] },
  property: { fr: ["État prendre mon terrain", "exproprié"], ar: ["الدولة تأخذ أرضي"], en: ["government take my land", "state take my land", "take my house"], dz: ["الدولة تديلي الارض"] },
};
