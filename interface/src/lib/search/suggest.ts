import { SUMMARIES } from "@/lib/summaries";
import { EVERYDAY } from "./phrasing";
import { indexTerms, isStopword, stemArabic, stemEnglish, stemFrench, tokenize } from "./text";
import { TOPICS } from "./topics";

/*
  When a question cannot be answered with confidence, offering a few likely
  subjects is more useful than a guess and more useful than silence. Every topic
  is treated as a small document made of its names, phrases and summaries.
*/

const vocabulary = new Map<string, Set<string>>();
const spread = new Map<string, number>();

for (const topic of TOPICS) {
  const everyday = EVERYDAY[topic.id] ?? {};
  const words = new Set<string>();
  const add = (phrases: string[], lang: "fr" | "ar" | "en") =>
    phrases.forEach((phrase) => indexTerms(phrase.replace(/^=/, ""), lang).forEach((stem) => words.add(stem)));
  add([topic.name.fr, ...topic.fr, ...(everyday.fr ?? [])], "fr");
  add([topic.name.ar, ...topic.ar, ...(everyday.ar ?? [])], "ar");
  add([topic.name.en, ...topic.en, ...(everyday.en ?? [])], "en");
  for (const phrase of [...(topic.dz ?? []), ...(everyday.dz ?? [])]) {
    for (const token of tokenize(phrase)) if (!isStopword(token)) words.add(token.arabic ? stemArabic(token.norm) : token.norm);
  }
  for (const [slug, keys] of Object.entries(topic.articles)) {
    add(keys.slice(0, 3).flatMap((key) => SUMMARIES[slug]?.[key] ?? []), "en");
  }
  vocabulary.set(topic.id, words);
  words.forEach((word) => spread.set(word, (spread.get(word) ?? 0) + 1));
}

/** The topics that share the most distinctive words with a question. */
export function suggestTopics(question: string, count = 3): string[] {
  const stems = new Set<string>();
  for (const token of tokenize(question)) {
    if (isStopword(token) || token.norm.length < 3) continue;
    if (token.arabic) stems.add(stemArabic(token.norm));
    else [token.norm, stemFrench(token.norm), stemEnglish(token.norm)].forEach((stem) => stems.add(stem));
  }
  return TOPICS.map((topic) => {
    const words = vocabulary.get(topic.id);
    let score = 0;
    for (const stem of stems) if (words?.has(stem)) score += Math.log(1 + TOPICS.length / (spread.get(stem) ?? 1));
    // Slightly favour focused topics over ones with a long word list.
    return { id: topic.id, score: score / Math.pow(words?.size ?? 1, 0.12) };
  })
    .filter((topic) => topic.score > 1.1)
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((topic) => topic.id);
}
