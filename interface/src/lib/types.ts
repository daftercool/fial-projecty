/** Languages a text can be stored in. */
export type Lang = "fr" | "ar" | "en";

/** Interface languages. */
export type Locale = "en" | "fr" | "ar";

/** What the question was written in. Darja may be in Arabic or Latin letters. */
export type QuestionLanguage = "ar" | "darja" | "fr" | "en";

export type Localized = Record<Locale, string>;

export type DocumentKind = "constitution" | "code" | "law" | "upload";
export type DocumentStatus = "uploaded" | "indexing" | "ready" | "failed";
export type PassageStatus = "modified" | "new" | "repealed";

export type DocumentSources = Partial<Record<Lang, { name: string; url: string }>>;

export interface DocumentSummary {
  id: string;
  slug: string;
  kind: DocumentKind;
  /** 1 = Constitution, 2 = code, 3 = law, 4 = private document. */
  rank: number;
  color: string;
  title: Localized;
  cite: Localized;
  reference: Localized | null;
  asOf: string | null;
  sources: DocumentSources | null;
  notes: Localized | null;
  languages: Lang[];
  filename: string | null;
  sizeBytes: number | null;
  pageCount: number | null;
  status: DocumentStatus;
  error: string | null;
  articleCount: number;
  passageCount: number;
  createdAt: string;
}

/**
 * One cited passage. `title`, `article_number` and `snippet` are the fields the
 * first version of the API returned, so existing clients keep working.
 */
export interface Citation {
  title: string;
  article_number: string | null;
  snippet: string;

  n: number;
  passage_id: number;
  document_id: string;
  document_slug: string;
  document_kind: DocumentKind;
  color: string;
  document_title: Localized;
  cite: Localized;
  label: string;
  article_key: string;
  lang: Lang;
  heading: string[];
  text: string;
  /** Character ranges inside `text` that support the answer. */
  highlights: [number, number][];
  cut_start: boolean;
  cut_end: boolean;
  page: number | null;
  status: PassageStatus | null;
  stale_since: string | null;
  amended_by: string[] | null;
  as_of: string | null;
  other_lang: Lang | null;
  /** Unofficial English summary. The law itself exists in Arabic and French only. */
  summary_en: string | null;
  score: number;
}

export type Engine = "quotes" | "gemini";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  language: QuestionLanguage | null;
  abstained: boolean;
  engine: Engine | null;
  citations: Citation[];
  /** Topic ids related to the answer, used for follow-up suggestions. */
  related: string[];
  /** "no_figure": a number was asked for and the cited articles do not give one. */
  caveat: "no_figure" | null;
  feedback: number;
  createdAt: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface Conversation extends ConversationSummary {
  messages: ChatMessage[];
}

export interface ArticleSide {
  passageId: number;
  label: string;
  heading: string[];
  text: string;
  status: PassageStatus | null;
  staleSince: string | null;
  amendedBy: string[] | null;
  page: number | null;
}

export interface Article {
  key: string;
  ordinal: number;
  sides: Partial<Record<Lang, ArticleSide>>;
}

/** Events sent by POST /api/ask, one JSON object per line. */
export type AskEvent =
  | { type: "start"; conversationId: string; title: string; language: QuestionLanguage }
  | { type: "sources"; citations: Citation[] }
  | { type: "delta"; text: string }
  | { type: "done"; message: ChatMessage }
  | { type: "error"; message: string };
