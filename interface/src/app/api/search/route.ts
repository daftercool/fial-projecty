import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { documents, passages } from "@/db/schema";
import { toCitation } from "@/lib/answer";
import { buildExcerpt } from "@/lib/search/excerpt";
import { ensureCorpus } from "@/lib/corpus";
import { analyzeQuestion } from "@/lib/search/query";
import { retrieve } from "@/lib/search/retrieve";
import type { QuestionLanguage } from "@/lib/types";
import { englishSummary } from "@/lib/summaries";
import { searchLegalAI } from "@/lib/legalai-client";
import { allow, isUuid, problem, readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

/** Finds articles by word, subject or number, without composing an answer. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const text = (query.get("q") ?? "").trim().slice(0, 300);
  if (!text) return Response.json({ results: [] });
  const visitorId = await readVisitor();
  if (!allow(`search:${visitorId ?? "anonymous"}`, 240, 60_000)) return problem("Too many searches. Try again in a minute.", 429);

  await ensureCorpus();
  const locale = query.get("lang");
  const fallback: QuestionLanguage = locale === "fr" || locale === "ar" ? locale : "en";
  const analysis = analyzeQuestion(text, fallback);
  const only = query.get("document");
  const language = analysis.language === "darja" ? "ar" : analysis.language;
  const limit = Math.min(30, Math.max(1, Number(query.get("limit") ?? 12) || 12));

  // Document-filtered searches can include private uploads, so retain Arena's visitor-scoped retriever.
  if (isUuid(only)) {
    await ensureCorpus();
    const hits = await retrieve({ analysis, visitorId, documentIds: [only], limit });
    return Response.json({
      results: hits.filter((hit) => hit.direct || hit.coverage > 0.25)
        .map((hit, i) => toCitation(hit, language, analysis, i + 1, 360)),
    });
  }

  try {
    const backendHits = await searchLegalAI(text, limit);
    const ids = backendHits.map((hit) => {
      const id = Number(hit.chunk.chunk_id.slice(hit.chunk.chunk_id.lastIndexOf(":") + 1));
      return Number.isSafeInteger(id) ? id : null;
    }).filter((id): id is number => id !== null);
    const rows = ids.length
      ? await db.select({ document: documents, passage: passages })
        .from(passages).innerJoin(documents, eq(passages.documentId, documents.id))
        .where(and(inArray(passages.id, ids), isNull(documents.ownerId)))
      : [];
    const byId = new Map(rows.map((row) => [row.passage.id, row]));
    const results = backendHits.flatMap((hit, index) => {
      const passageId = Number(hit.chunk.chunk_id.slice(hit.chunk.chunk_id.lastIndexOf(":") + 1));
      const row = byId.get(passageId);
      if (!row) return [];
      const { document, passage } = row;
      const excerpt = buildExcerpt(passage.content, passage.lang, analysis.units, 360);
      return [{
        title: document.title[language], article_number: passage.articleNumber, snippet: excerpt.snippet,
        n: index + 1, passage_id: passage.id, document_id: document.id, document_slug: document.slug,
        document_kind: document.kind, color: document.color, document_title: document.title, cite: document.cite,
        label: passage.label, article_key: passage.articleKey, lang: passage.lang, heading: passage.heading,
        text: excerpt.text, highlights: excerpt.highlights, cut_start: excerpt.cutStart, cut_end: excerpt.cutEnd,
        page: passage.page, status: passage.status, stale_since: passage.staleSince,
        amended_by: passage.amendedBy, as_of: document.asOf, other_lang: null,
        summary_en: englishSummary(document.slug, passage.articleKey), score: Math.round(hit.score * 100) / 100,
      }];
    });
    return Response.json({ results });
  } catch (error) {
    return problem(error instanceof Error ? error.message : "Legal AI search is unavailable.", 503);
  }
}
