import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appMeta, documents, passages } from "@/db/schema";
import { ensureSchema } from "@/db/setup";
import { indexTerms } from "@/lib/search/text";
import { englishSummary, SUMMARIES } from "@/lib/summaries";
import type { DocumentKind, DocumentSources, Lang, Localized, PassageStatus } from "@/lib/types";

/**
 * Loads the laws in /corpus into PostgreSQL. It runs once per version of the
 * files, so starting the server again is cheap.
 *
 * Raise INDEX_VERSION when the text processing in lib/search/text.ts changes.
 */
const INDEX_VERSION = "10";
const META_KEY = "corpus_version";
const LOCK_ID = 7_118_405;
const LAWS = [
  "constitution",
  "civil",
  "famille",
  "nationalite",
  "travail",
  "duree",
  "pratiques",
  "ecommerce",
  "consommateur",
];

interface CorpusSide {
  text: string;
  heads: string[];
  status?: PassageStatus;
  staleSince?: string;
  amendedBy?: string[];
}

interface CorpusFile {
  slug: string;
  order: number;
  kind: DocumentKind;
  rank: number;
  color: string;
  title: Localized;
  cite: Localized;
  reference: Localized;
  asOf: string;
  sources: DocumentSources;
  notes: Localized | null;
  articles: ({ key: string; num: number; label: Partial<Record<Lang, string>> } & Partial<Record<Lang, CorpusSide>>)[];
}

let ready: Promise<void> | null = null;

/** Resolves once the tables exist and the laws are loaded. Call it before any query. */
export function ensureCorpus(): Promise<void> {
  ready ??= load().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

async function load(): Promise<void> {
  await ensureSchema();
  const files = await Promise.all(
    LAWS.map((name) => readFile(path.join(process.cwd(), "corpus", `${name}.json`), "utf8")),
  );
  const version = createHash("sha1").update(INDEX_VERSION).update(JSON.stringify(SUMMARIES)).update(files.join("\n")).digest("hex");

  await db.transaction(async (tx) => {
    // Several workers can start at once; only one should load the texts.
    await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_ID})`);
    const [meta] = await tx.select().from(appMeta).where(eq(appMeta.key, META_KEY));
    if (meta?.value === version) return;

    for (const source of files) {
      const law = JSON.parse(source) as CorpusFile;
      const languages = (["fr", "ar", "en"] as const).filter((lang) => law.articles.some((article) => article[lang]));
      const values = {
        slug: law.slug,
        ownerId: null,
        kind: law.kind,
        rank: law.rank,
        color: law.color,
        title: law.title,
        cite: law.cite,
        reference: law.reference,
        asOf: law.asOf,
        sources: law.sources,
        notes: law.notes,
        languages: [...languages],
        status: "ready" as const,
        articleCount: law.articles.length,
        sortOrder: law.order,
        updatedAt: new Date(),
      };
      // Keep the id so that saved conversations still point to the right text.
      const [{ id }] = await tx
        .insert(documents)
        .values(values)
        .onConflictDoUpdate({ target: documents.slug, set: values })
        .returning({ id: documents.id });

      const rows = law.articles.flatMap((article, ordinal) =>
        languages.flatMap((lang) => {
          const side = article[lang];
          if (!side) return [];
          const terms = indexTerms(side.text, lang);
          return [
            {
              documentId: id,
              lang,
              ordinal,
              articleKey: article.key,
              articleNumber: (article.label[lang] ?? article.key).replace(/^(?:Art\.|المادة)\s*/, ""),
              label: article.label[lang] ?? article.key,
              heading: side.heads,
              content: side.text,
              status: side.status ?? null,
              staleSince: side.staleSince ?? null,
              amendedBy: side.amendedBy ?? null,
              terms: terms.join(" "),
              headTerms: indexTerms(side.heads.slice(-2).join(" "), lang).join(" "),
              glossTerms: indexTerms(englishSummary(law.slug, article.key) ?? "", "en").join(" "),
              tokenCount: terms.length,
            },
          ];
        }),
      );
      await tx.delete(passages).where(eq(passages.documentId, id));
      for (let i = 0; i < rows.length; i += 400) await tx.insert(passages).values(rows.slice(i, i + 400));
      await tx.update(documents).set({ passageCount: rows.length }).where(eq(documents.id, id));
    }

    await tx
      .insert(appMeta)
      .values({ key: META_KEY, value: version })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: version, updatedAt: new Date() } });
  });
}
