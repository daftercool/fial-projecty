import { toCitation } from "@/lib/answer";
import { ensureCorpus } from "@/lib/corpus";
import { analyzeQuestion } from "@/lib/search/query";
import { retrieve } from "@/lib/search/retrieve";
import type { QuestionLanguage } from "@/lib/types";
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
  const hits = await retrieve({
    analysis,
    visitorId,
    documentIds: isUuid(only) ? [only] : undefined,
    limit: Math.min(30, Math.max(1, Number(query.get("limit") ?? 12) || 12)),
  });
  const language = analysis.language === "darja" ? "ar" : analysis.language;
  return Response.json({
    results: hits.filter((hit) => hit.direct || hit.coverage > 0.25).map((hit, i) => toCitation(hit, language, analysis, i + 1, 360)),
  });
}
