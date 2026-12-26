/**
 * Checks search quality against questions with a known answer.
 *
 *   DATABASE_URL=... npx tsx scripts/check-search.ts
 *
 * Run it after editing the topics, the everyday phrasing or the text processing.
 * Each line is a question and the article it should lead to, or null when the
 * laws do not answer it. Add the questions people really ask.
 */
import { pool } from "@/db";
import { findAnswer, isSupported, likelyTopics, selectHits } from "@/lib/answer";
import { ensureCorpus } from "@/lib/corpus";
import { nearestTopics } from "@/lib/search/meaning";
import { analyzeQuestion } from "@/lib/search/query";
import { TOPIC_BY_ID } from "@/lib/search/topics";
import questions from "./questions.json";

type Outcome = "found" | "suggested" | "refused" | "other" | "wrong";

async function check(question: string, wanted: string | null): Promise<{ outcome: Outcome; got: string[] }> {
  const near = await nearestTopics(question, 8);
  const { analysis, hits } = await findAnswer(analyzeQuestion(question, "fr"), near, { visitorId: null });
  const answered = isSupported(hits, analysis);
  const got = answered
    ? selectHits(hits, 4).map((hit) => `${(hit.sides.fr ?? hit.sides.ar)?.slug}:${hit.articleKey}`)
    : likelyTopics(question, near);
  if (!wanted) return { outcome: answered ? "wrong" : "refused", got };
  if (answered) return { outcome: got.includes(wanted) ? "found" : "other", got };
  const [slug, key] = wanted.split(":");
  const suggested = got.some((id) => TOPIC_BY_ID.get(id)?.articles[slug]?.includes(key));
  return { outcome: suggested ? "suggested" : "refused", got };
}

async function main() {
  await ensureCorpus();
  const answerable: Record<string, number> = {};
  const outOfScope: Record<string, number> = {};
  for (const [question, wanted] of questions as [string, string | null][]) {
    const { outcome, got } = await check(question, wanted);
    const tally = wanted ? answerable : outOfScope;
    tally[outcome] = (tally[outcome] ?? 0) + 1;
    if (wanted ? outcome !== "found" : outcome === "wrong") {
      console.log(`${outcome.padEnd(9)} ${question}\n          wanted ${wanted ?? "no answer"}, got ${got.join(", ") || "nothing"}`);
    }
  }
  console.log("\nQuestions the laws answer:", answerable);
  console.log("Questions they do not:   ", outOfScope);
  await pool.end();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
