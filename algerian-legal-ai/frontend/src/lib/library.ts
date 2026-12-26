import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { documents, passages } from "@/db/schema";
import { ensureCorpus } from "@/lib/corpus";
import type { Article, DocumentSummary } from "@/lib/types";

type DocumentRow = Omit<typeof documents.$inferSelect, "pendingPages">;

const summaryColumns = {
  id: documents.id,
  slug: documents.slug,
  ownerId: documents.ownerId,
  kind: documents.kind,
  rank: documents.rank,
  color: documents.color,
  title: documents.title,
  cite: documents.cite,
  reference: documents.reference,
  asOf: documents.asOf,
  sources: documents.sources,
  notes: documents.notes,
  languages: documents.languages,
  filename: documents.filename,
  mimeType: documents.mimeType,
  sizeBytes: documents.sizeBytes,
  pageCount: documents.pageCount,
  status: documents.status,
  error: documents.error,
  isSynthetic: documents.isSynthetic,
  articleCount: documents.articleCount,
  passageCount: documents.passageCount,
  sortOrder: documents.sortOrder,
  createdAt: documents.createdAt,
  updatedAt: documents.updatedAt,
};

export function toSummary(row: DocumentRow): DocumentSummary {
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    rank: row.rank,
    color: row.color,
    title: row.title,
    cite: row.cite,
    reference: row.reference,
    asOf: row.asOf,
    sources: row.sources,
    notes: row.notes,
    languages: row.languages,
    filename: row.filename,
    sizeBytes: row.sizeBytes,
    pageCount: row.pageCount,
    status: row.status,
    error: row.error,
    articleCount: row.articleCount,
    passageCount: row.passageCount,
    createdAt: row.createdAt.toISOString(),
  };
}

const visible = (visitorId: string | null) =>
  visitorId ? or(isNull(documents.ownerId), eq(documents.ownerId, visitorId)) : isNull(documents.ownerId);

/** The laws, followed by the visitor's own files. */
export async function listDocuments(visitorId: string | null): Promise<DocumentSummary[]> {
  await ensureCorpus();
  const rows = await db
    .select(summaryColumns)
    .from(documents)
    .where(visible(visitorId))
    .orderBy(asc(documents.sortOrder), asc(documents.createdAt));
  return rows.map(toSummary);
}

export async function findDocument(slug: string, visitorId: string | null): Promise<DocumentSummary | null> {
  await ensureCorpus();
  const [row] = await db
    .select(summaryColumns)
    .from(documents)
    .where(and(eq(documents.slug, slug), visible(visitorId)));
  return row ? toSummary(row) : null;
}

export async function deleteUpload(id: string, visitorId: string): Promise<boolean> {
  const removed = await db
    .delete(documents)
    .where(and(eq(documents.id, id), eq(documents.ownerId, visitorId)))
    .returning({ id: documents.id });
  return removed.length > 0;
}

export async function ordinalOf(documentId: string, articleKey: string): Promise<number | null> {
  const [row] = await db
    .select({ ordinal: passages.ordinal })
    .from(passages)
    .where(and(eq(passages.documentId, documentId), eq(passages.articleKey, articleKey)))
    .limit(1);
  return row?.ordinal ?? null;
}

/** Articles `from` to `to` (inclusive), with their language versions side by side. */
export async function articlesBetween(documentId: string, from: number, to: number): Promise<Article[]> {
  const rows = await db
    .select({
      passageId: passages.id,
      lang: passages.lang,
      ordinal: passages.ordinal,
      key: passages.articleKey,
      label: passages.label,
      heading: passages.heading,
      text: passages.content,
      status: passages.status,
      staleSince: passages.staleSince,
      amendedBy: passages.amendedBy,
      page: passages.page,
    })
    .from(passages)
    .where(and(eq(passages.documentId, documentId), sql`${passages.ordinal} between ${from} and ${to}`))
    .orderBy(asc(passages.ordinal));
  const articles = new Map<string, Article>();
  for (const { lang, ordinal, key, ...side } of rows) {
    const article = articles.get(key) ?? { key, ordinal, sides: {} };
    article.sides[lang] = side;
    articles.set(key, article);
  }
  return [...articles.values()];
}

export interface OutlineEntry {
  key: string;
  ordinal: number;
  fr: string[] | null;
  ar: string[] | null;
}

/** Where each section starts, for the table of contents. */
export async function outlineOf(documentId: string): Promise<OutlineEntry[]> {
  const rows = await db
    .select({ key: passages.articleKey, ordinal: passages.ordinal, lang: passages.lang, heading: passages.heading })
    .from(passages)
    .where(eq(passages.documentId, documentId))
    .orderBy(asc(passages.ordinal));
  const byOrdinal = new Map<number, OutlineEntry>();
  for (const row of rows) {
    const entry = byOrdinal.get(row.ordinal) ?? { key: row.key, ordinal: row.ordinal, fr: null, ar: null };
    if (row.lang === "ar") entry.ar = row.heading;
    else entry.fr = row.heading;
    byOrdinal.set(row.ordinal, entry);
  }
  const outline: OutlineEntry[] = [];
  let last = "";
  for (const entry of [...byOrdinal.values()].sort((a, b) => a.ordinal - b.ordinal)) {
    const signature = (entry.fr ?? entry.ar ?? []).join(" / ");
    if (signature && signature !== last) outline.push(entry);
    last = signature || last;
  }
  return outline;
}

export async function indexStats(visitorId: string | null) {
  await ensureCorpus();
  const [row] = await db
    .select({
      documents: sql<number>`count(*)::int`,
      passages: sql<number>`coalesce(sum(${documents.passageCount}), 0)::int`,
    })
    .from(documents)
    .where(and(visible(visitorId), eq(documents.status, "ready")));
  return row;
}
