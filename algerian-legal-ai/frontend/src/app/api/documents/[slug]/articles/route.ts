import { articlesBetween, findDocument, ordinalOf } from "@/lib/library";
import { problem, readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const count = (value: string | null, fallback: number) => {
  const number = Number(value ?? fallback);
  return Number.isFinite(number) ? Math.min(60, Math.max(0, Math.floor(number))) : fallback;
};

/** Articles around one article (?around=39) or from a position (?from=120). */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const query = new URL(request.url).searchParams;
  const document = await findDocument((await params).slug, await readVisitor());
  if (!document) return problem("This text was not found.", 404);

  let from: number;
  let to: number;
  const around = query.get("around");
  if (around) {
    const at = await ordinalOf(document.id, around);
    if (at === null) return problem("This article was not found.", 404);
    from = Math.max(0, at - count(query.get("before"), 1));
    to = at + count(query.get("after"), 3);
  } else {
    from = Math.max(0, Math.floor(Number(query.get("from") ?? 0)) || 0);
    to = from + Math.max(1, count(query.get("limit"), 6)) - 1;
  }
  const articles = await articlesBetween(document.id, from, to);
  return Response.json({
    articles,
    hasBefore: from > 0,
    hasAfter: (articles.at(-1)?.ordinal ?? 0) < document.articleCount - 1,
  });
}
