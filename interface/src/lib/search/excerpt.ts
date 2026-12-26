import type { Lang } from "@/lib/types";
import type { Unit } from "./query";
import { indexTerms } from "./text";

export interface Excerpt {
  text: string;
  highlights: [number, number][];
  cutStart: boolean;
  cutEnd: boolean;
  /** The highlighted words alone. */
  snippet: string;
}

interface Segment {
  start: number;
  end: number;
  line: number;
  score: number;
}

const SENTENCE_END = /[.!?؟](?=\s+["«“(]?[\p{Lu}\u0621-\u064A\d])/gu;
const FIGURE =
  /\d|\b(?:un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|trente|quarante|moiti[ée]|quart|tiers|huiti[èe]me|sixi[èe]me|douzi[èe]me)\b|(?:واحد|اثن|ثلاث|أربع|خمس|ست|سبع|ثمان|تسع|عشر|نصف|ربع|ثلث|سدس|ثمن|يومين|شهرين|سنتين)/i;

const REFERENCES = /(?:articles?|art\.|alinéas?|n°|المادة|المادتين|المواد|رقم)\s*\(?[\d\s,.()/-]+(?:(?:et|à|ou|و|إلى)\s*\(?\d+\)?)?/gi;
const AMOUNT =
  /\d|\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|trente|quarante|moiti[ée]|quart|tiers|huiti[èe]me|sixi[èe]me|douzi[èe]me)\b|(?:ثلاث|أربع|خمس|ستة|سبع|ثمان|تسع|عشر|نصف|ربع|ثلث|سدس|يومين|شهرين|سنتين)/i;

/** True when a text states a quantity, not counting numbers that refer to other articles. */
export const hasFigure = (text: string) => AMOUNT.test(text.replace(REFERENCES, " "));

function segmentsOf(content: string): Segment[] {
  const segments: Segment[] = [];
  let offset = 0;
  content.split("\n").forEach((line, index) => {
    let start = 0;
    for (const match of line.matchAll(SENTENCE_END)) {
      const end = match.index + 1;
      segments.push({ start: offset + start, end: offset + end, line: index, score: 0 });
      start = end;
      while (line[start] === " ") start++;
    }
    if (start < line.length) segments.push({ start: offset + start, end: offset + line.length, line: index, score: 0 });
    offset += line.length + 1;
  });
  return segments;
}

function scoreSegment(text: string, lang: Lang, units: Unit[], wantsFigure: boolean): number {
  const stems = new Set(indexTerms(text, lang));
  let score = 0;
  for (const unit of units) {
    let best = 0;
    for (const phrase of unit.phrases[lang]) {
      const present = phrase.filter((stem) => stems.has(stem)).length / phrase.length;
      if (present === 1) best = Math.max(best, 1 + 0.15 * (phrase.length - 1));
      else if (present >= 0.5) best = Math.max(best, 0.35);
    }
    score += best * unit.weight;
  }
  if (score > 0 && wantsFigure && FIGURE.test(text)) score *= 1.45;
  return score;
}

/**
 * Picks the sentences that support the answer and, for long articles, a window
 * around them. The text itself is never rewritten.
 */
export function buildExcerpt(content: string, lang: Lang, units: Unit[], max = 900): Excerpt {
  const segments = segmentsOf(content);
  const wantsFigure = units.some((unit) => unit.numeric);
  for (const segment of segments) {
    segment.score = scoreSegment(content.slice(segment.start, segment.end), lang, units, wantsFigure);
  }
  const top = Math.max(0, ...segments.map((segment) => segment.score));
  let chosen = top > 0 ? segments.filter((segment) => segment.score >= top * 0.9).slice(0, 2) : [];
  // Marking every line of a short article says nothing, so keep only the best one.
  if (chosen.length === segments.length && segments.length > 1) {
    chosen = [segments.reduce((a, b) => (b.score > a.score ? b : a))];
  }

  let start = 0;
  let end = content.length;
  if (content.length > max) {
    const lines = content.split("\n");
    const starts: number[] = [];
    lines.reduce((position, line) => (starts.push(position), position + line.length + 1), 0);
    const anchor = chosen[0]?.line ?? 0;
    let first = anchor;
    let last = Math.max(anchor, chosen.at(-1)?.line ?? anchor);
    const size = () => starts[last] + lines[last].length - starts[first];
    if (size() > max) last = anchor;
    // A list needs its opening line; after that, extend forward, then back.
    while (first > 0 && !lines[first - 1].trimEnd().endsWith(":") && size() + lines[first - 1].length < max * 0.5) first--;
    if (first > 0 && size() + lines[first - 1].length < max) first--;
    while (last < lines.length - 1 && size() + lines[last + 1].length < max) last++;
    while (first > 0 && size() + lines[first - 1].length < max) first--;
    start = starts[first];
    end = starts[last] + lines[last].length;
  }

  const text = content.slice(start, end);
  const highlights = chosen
    .filter((segment) => segment.start >= start && segment.end <= end)
    .map((segment): [number, number] => [segment.start - start, segment.end - start]);
  const snippet =
    highlights.map(([from, to]) => text.slice(from, to)).join(" ").slice(0, 420) ||
    text.replace(/\s+/g, " ").slice(0, 320);

  return { text, highlights, cutStart: start > 0, cutEnd: end < content.length, snippet };
}
