import { readFile } from "node:fs/promises";
import path from "node:path";
import { SUMMARIES } from "@/lib/summaries";
import { EVERYDAY } from "./phrasing";
import { TOPICS } from "./topics";

/*
  Estimates what a question is about when its words are not in the topic index.
  The result confirms a weak match or is offered as a suggestion. It is not
  precise enough to choose an answer alone.

  corpus/meaning.bin holds one small vector per word piece, cut down from the
  multilingual model potion-multilingual-128M (MinishLab, MIT licence) to the
  Arabic, French and English vocabulary. A sentence is the average of its pieces,
  so this needs no AI runtime and takes well under a millisecond.
*/

interface Model {
  dims: number;
  index: Map<string, number>;
  scores: number[];
  scale: number[];
  vectors: Int8Array;
}

interface TopicVectors {
  id: string;
  vectors: Float32Array[];
}

interface Loaded {
  model: Model;
  topics: TopicVectors[];
}

const LONGEST_PIECE = 20;

function words(text: string): string[] {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Splits a word into the most likely sequence of known pieces. */
function pieces(word: string, model: Model): number[] {
  const text = `▁${word}`;
  const best = new Float64Array(text.length + 1).fill(-Infinity);
  const from = new Int32Array(text.length + 1);
  best[0] = 0;
  for (let end = 1; end <= text.length; end++) {
    for (let start = Math.max(0, end - LONGEST_PIECE); start < end; start++) {
      const id = model.index.get(text.slice(start, end));
      const gain = id !== undefined ? model.scores[id] : end - start === 1 ? -30 : -Infinity;
      if (best[start] + gain > best[end]) {
        best[end] = best[start] + gain;
        from[end] = start;
      }
    }
  }
  const ids: number[] = [];
  for (let end = text.length; end > 0; end = from[end]) {
    const id = model.index.get(text.slice(from[end], end));
    if (id !== undefined) ids.push(id);
  }
  return ids;
}

function embed(text: string, model: Model): Float32Array {
  const sum = new Float32Array(model.dims);
  for (const word of words(text)) {
    for (const id of pieces(word, model)) {
      const offset = id * model.dims;
      for (let d = 0; d < model.dims; d++) sum[d] += model.vectors[offset + d] * model.scale[d];
    }
  }
  let length = 0;
  for (const value of sum) length += value * value;
  length = Math.sqrt(length) || 1;
  return sum.map((value) => value / length);
}

async function load(): Promise<Loaded | null> {
  try {
    const file = await readFile(path.join(process.cwd(), "corpus", "meaning.bin"));
    const headerEnd = 4 + file.readUInt32LE(0);
    const header = JSON.parse(file.toString("utf8", 4, headerEnd)) as {
      dims: number;
      scale: number[];
      tokens: string[];
      scores: number[];
    };
    const model: Model = {
      dims: header.dims,
      scale: header.scale,
      scores: header.scores,
      index: new Map(header.tokens.map((token, i) => [token, i])),
      vectors: new Int8Array(file.buffer, file.byteOffset + headerEnd, header.tokens.length * header.dims),
    };
    const topics = TOPICS.map((topic) => {
      const everyday = EVERYDAY[topic.id] ?? {};
      const lines = [
        ...Object.values(topic.name),
        ...topic.fr, ...topic.ar, ...topic.en, ...(topic.dz ?? []),
        ...Object.values(everyday).flat(),
        ...Object.entries(topic.articles).flatMap(([slug, keys]) => keys.slice(0, 4).flatMap((key) => SUMMARIES[slug]?.[key] ?? [])),
      ];
      return { id: topic.id, vectors: lines.map((line) => embed(line.replace(/^=/, ""), model)) };
    });
    return { model, topics };
  } catch (error) {
    // Search still works without it, only less forgiving about wording.
    console.error("The meaning index could not be loaded.", error);
    return null;
  }
}

let loaded: Promise<Loaded | null> | null = null;

export interface NearTopic {
  id: string;
  score: number;
}

/** Topics closest in meaning to a question, best first. Scores run from 0 to 1. */
export async function nearestTopics(question: string, count = 3): Promise<NearTopic[]> {
  loaded ??= load();
  const data = await loaded;
  if (!data) return [];
  const target = embed(question, data.model);
  return data.topics
    .map(({ id, vectors }) => {
      const similar = vectors
        .map((vector) => {
          let dot = 0;
          for (let d = 0; d < vector.length; d++) dot += vector[d] * target[d];
          return dot;
        })
        .sort((a, b) => b - a);
      const top = similar.slice(0, 4);
      return { id, score: 0.7 * top[0] + 0.3 * (top.reduce((a, b) => a + b, 0) / top.length) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, count);
}
