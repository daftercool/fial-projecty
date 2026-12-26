import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  Citation,
  DocumentKind,
  DocumentSources,
  DocumentStatus,
  Engine,
  Lang,
  Localized,
  PassageStatus,
  QuestionLanguage,
} from "@/lib/types";

const tsvector = customType<{ data: string; driverData: string }>({
  dataType() {
    return "tsvector";
  },
});

/** Laws that ship with the app (owner_id is null) and files people add. */
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    ownerId: text("owner_id"),
    kind: text("kind").$type<DocumentKind>().notNull(),
    rank: integer("rank").notNull().default(4),
    color: text("color").notNull(),
    title: jsonb("title").$type<Localized>().notNull(),
    cite: jsonb("cite").$type<Localized>().notNull(),
    reference: jsonb("reference").$type<Localized>(),
    asOf: text("as_of"),
    sources: jsonb("sources").$type<DocumentSources>(),
    notes: jsonb("notes").$type<Localized>(),
    languages: text("languages").array().$type<Lang[]>().notNull().default(sql`'{}'::text[]`),
    filename: text("filename"),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes"),
    pageCount: integer("page_count"),
    status: text("status").$type<DocumentStatus>().notNull().default("ready"),
    error: text("error"),
    /** Extracted text, kept only between upload and indexing. */
    pendingPages: jsonb("pending_pages").$type<string[]>(),
    isSynthetic: boolean("is_synthetic").notNull().default(false),
    articleCount: integer("article_count").notNull().default(0),
    passageCount: integer("passage_count").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(100),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("documents_slug_idx").on(t.slug), index("documents_owner_idx").on(t.ownerId)],
);

/** One article in one language. The two versions of an article share `article_key`. */
export const passages = pgTable(
  "passages",
  {
    id: serial("id").primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    lang: text("lang").$type<Lang>().notNull(),
    ordinal: integer("ordinal").notNull(),
    articleKey: text("article_key").notNull(),
    articleNumber: text("article_number"),
    label: text("label").notNull(),
    heading: jsonb("heading").$type<string[]>().notNull().default([]),
    content: text("content").notNull(),
    page: integer("page"),
    status: text("status").$type<PassageStatus>(),
    /** Set when this wording was replaced by a later law, e.g. "17-11". */
    staleSince: text("stale_since"),
    amendedBy: text("amended_by").array().$type<string[]>(),
    terms: text("terms").notNull(),
    headTerms: text("head_terms").notNull().default(""),
    /** Stems of the English summary, so plain English questions can match. */
    glossTerms: text("gloss_terms").notNull().default(""),
    tokenCount: integer("token_count").notNull().default(0),
    tsv: tsvector("tsv").generatedAlwaysAs(
      sql`array_to_tsvector(string_to_array(btrim(terms || ' ' || btrim(head_terms || ' ' || gloss_terms)), ' '))`,
    ),
  },
  (t) => [
    index("passages_tsv_idx").using("gin", t.tsv),
    index("passages_order_idx").on(t.documentId, t.lang, t.ordinal),
    index("passages_article_idx").on(t.documentId, t.articleKey),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitorId: text("visitor_id").notNull(),
    title: text("title").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("conversations_visitor_idx").on(t.visitorId, t.updatedAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    language: text("language").$type<QuestionLanguage>(),
    abstained: boolean("abstained").notNull().default(false),
    engine: text("engine").$type<Engine>(),
    citations: jsonb("citations").$type<Citation[]>().notNull().default([]),
    related: jsonb("related").$type<string[]>().notNull().default([]),
    caveat: text("caveat").$type<"no_figure">(),
    feedback: smallint("feedback").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
