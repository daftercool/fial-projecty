import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { DocumentKind, Lang, Localized, PassageStatus, QuestionLanguage } from "@/lib/types";
import type { Analysis, Phrase, Unit } from "./query";

export interface PassageRow {
  id: number;
  documentId: string;
  slug: string;
  kind: DocumentKind;
  color: string;
  title: Localized;
  cite: Localized;
  asOf: string | null;
  sortOrder: number;
  lang: Lang;
  ordinal: number;
  articleKey: string;
  articleNumber: string | null;
  label: string;
  heading: string[];
  content: string;
  page: number | null;
  status: PassageStatus | null;
  staleSince: string | null;
  amendedBy: string[] | null;
  terms: string;
  headTerms: string;
  glossTerms: string;
}

/** An article, with every language version that is available. */
export interface Hit {
  documentId: string;
  articleKey: string;
  sides: Partial<Record<Lang, PassageRow>>;
  score: number;
  /** Share of the question's ideas this article covers, 0 to 1. */
  coverage: number;
  /** How many separate ideas of the question it contains. */
  matched: number;
  /** Named directly in the question ("article 39"). */
  direct: boolean;
}

export interface RetrieveOptions {
  analysis: Analysis;
  visitorId: string | null;
  documentIds?: string[];
  limit?: number;
}

const K1 = 1.2;
const B = 0.45;

export function visibleTo(visitorId: string | null): SQL {
  return visitorId ? sql`(d.owner_id is null or d.owner_id = ${visitorId})` : sql`d.owner_id is null`;
}

function scopeTo(documentIds?: string[]): SQL {
  if (!documentIds?.length) return sql``;
  return sql` and d.id in (${sql.join(documentIds.map((id) => sql`${id}::uuid`), sql`, `)})`;
}

const COLUMNS = sql`
  p.id, p.document_id as "documentId", d.slug, d.kind, d.color, d.title, d.cite, d.as_of as "asOf",
  d.sort_order as "sortOrder", p.lang, p.ordinal, p.article_key as "articleKey", p.article_number as "articleNumber",
  p.label, p.heading, p.content, p.page, p.status, p.stale_since as "staleSince", p.amended_by as "amendedBy",
  p.terms, p.head_terms as "headTerms", p.gloss_terms as "glossTerms"`;

const lexeme = (stem: string) => `'${stem.replace(/['\\]/g, "")}'`;
const phraseQuery = (phrase: Phrase) => (phrase.length > 1 ? `(${phrase.map(lexeme).join(" & ")})` : lexeme(phrase[0]));

/** Everything that would count as a mention of this idea, in any language. */
function unitQuery(unit: Unit): string | null {
  const all = [...unit.phrases.fr, ...unit.phrases.ar, ...unit.phrases.en].map(phraseQuery);
  return all.length ? [...new Set(all)].join(" | ") : null;
}

async function rows<T>(query: SQL): Promise<T[]> {
  return (await db.execute(query)).rows as T[];
}

/** Finds the articles that best cover the question. */
export async function retrieve({ analysis, visitorId, documentIds, limit = 8 }: RetrieveOptions): Promise<Hit[]> {
  const everywhere = sql`${visibleTo(visitorId)} and d.status = 'ready'`;
  const where = sql`${everywhere}${scopeTo(documentIds)}`;

  if (analysis.articleRefs.length) {
    const direct = await findArticles(analysis, where);
    if (direct.length) return direct.slice(0, limit);
  }

  const units = analysis.units;
  const searchable = units.map((unit) => ({ unit, query: unitQuery(unit) }));
  const active = searchable.filter((item): item is { unit: Unit; query: string } => item.query !== null);
  if (!active.length) return [];

  const counts = active.map(
    ({ query }, i) => sql`count(*) filter (where p.tsv @@ ${query}::tsquery)::int as ${sql.raw(`u${i}`)}`,
  );
  const [stats] = await rows<Record<string, number>>(sql`
    select count(*)::int as n, coalesce(avg(p.token_count), 40)::float8 as avg, ${sql.join(counts, sql`, `)}
    from passages p join documents d on d.id = p.document_id
    where ${everywhere} and p.status is distinct from 'repealed'`);
  const total = Math.max(1, stats.n);

  // Rarity is measured across every text, because a single short file says little about it.
  // Rare ideas weigh more than common ones. Words the texts never use get a modest,
  // fixed weight: they lower the coverage without drowning the rest.
  const importance = new Map<Unit, number>();
  // Dialect varies a lot, so unknown Darja words count for less.
  const unknown = analysis.topics.length ? (analysis.language === "darja" ? 1.5 : 3) : 6;
  for (const { unit } of searchable) importance.set(unit, unit.weight * (unit.kind === "outside" ? 4 : unknown));
  active.forEach(({ unit }, i) => {
    const df = stats[`u${i}`];
    if (df > 0) importance.set(unit, unit.weight * Math.log(1 + (total - df + 0.5) / (df + 0.5)));
  });

  const picks = units.flatMap((unit) =>
    Object.entries(unit.articles).flatMap(([slug, keys]) => keys.map((key) => sql`(${slug}, ${key})`)),
  );
  const any = active.map(({ query }) => `(${query})`).join(" | ");
  const pre = sql.join(
    active.map(({ unit, query }) => sql`(case when p.tsv @@ ${query}::tsquery then ${importance.get(unit) ?? 0}::float8 else 0 end)`),
    sql` + `,
  );
  const candidates = await rows<PassageRow>(sql`
    select ${COLUMNS}
    from passages p join documents d on d.id = p.document_id
    where ${where} and p.status is distinct from 'repealed'
      and (p.tsv @@ ${any}::tsquery ${picks.length ? sql`or (d.slug, p.article_key) in (${sql.join(picks, sql`, `)})` : sql``})
    order by ${picks.length ? sql`((d.slug, p.article_key) in (${sql.join(picks, sql`, `)})) desc, ` : sql``}(${pre}) desc, p.id
    limit 320`);

  const groups = new Map<string, Hit>();
  for (const row of candidates) {
    const { score, coverage, matched } = scorePassage(row, units, importance, stats.avg);
    if (score <= 0) continue;
    const boost = analysis.laws.length ? (analysis.laws.includes(row.slug) ? 1.4 : 0.75) : 1;
    const id = `${row.documentId}:${row.articleKey}`;
    const hit = groups.get(id) ?? {
      documentId: row.documentId,
      articleKey: row.articleKey,
      sides: {},
      score: 0,
      coverage: 0,
      matched: 0,
      direct: false,
    };
    hit.sides[row.lang] = row;
    hit.score = Math.max(hit.score, score * boost);
    hit.coverage = Math.max(hit.coverage, coverage);
    hit.matched = Math.max(hit.matched, matched);
    groups.set(id, hit);
  }

  const best = [...groups.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  await loadOtherSides(best);
  return best;
}

async function findArticles(analysis: Analysis, where: SQL): Promise<Hit[]> {
  const inLaws = analysis.laws.length
    ? sql` and d.slug in (${sql.join(analysis.laws.map((slug) => sql`${slug}`), sql`, `)})`
    : sql``;
  const found = await rows<PassageRow>(sql`
    select ${COLUMNS} from passages p join documents d on d.id = p.document_id
    where ${where}${inLaws} and p.article_key in (${sql.join(analysis.articleRefs.map((key) => sql`${key}`), sql`, `)})
    order by d.sort_order, p.ordinal limit 60`);

  // "Article 39" exists in most texts. When no law is named, prefer the one whose
  // wording fits the rest of the question.
  const topicDocs = new Set(analysis.units.flatMap((unit) => Object.keys(unit.articles)));
  const groups = new Map<string, Hit>();
  for (const row of found) {
    const id = `${row.documentId}:${row.articleKey}`;
    const hit = groups.get(id) ?? {
      documentId: row.documentId,
      articleKey: row.articleKey,
      sides: {},
      score: 100 - row.sortOrder + (topicDocs.has(row.slug) ? 200 : 0),
      coverage: 1,
      matched: 1,
      direct: true,
    };
    hit.sides[row.lang] = row;
    groups.set(id, hit);
  }
  const hits = [...groups.values()].sort((a, b) => b.score - a.score);
  return hits.some((hit) => hit.score >= 200) ? hits.filter((hit) => hit.score >= 200) : hits;
}

async function loadOtherSides(hits: Hit[]): Promise<void> {
  if (!hits.length) return;
  const pairs = hits.map((hit) => sql`(${hit.documentId}::uuid, ${hit.articleKey})`);
  const all = await rows<PassageRow>(sql`
    select ${COLUMNS} from passages p join documents d on d.id = p.document_id
    where (p.document_id, p.article_key) in (${sql.join(pairs, sql`, `)})`);
  for (const row of all) {
    const hit = hits.find((h) => h.documentId === row.documentId && h.articleKey === row.articleKey);
    if (hit && row.content) hit.sides[row.lang] ??= row;
  }
}

/* ----------------------------------------------------------------- Scoring */

type Positions = Map<string, number[]>;

function positionsOf(terms: string): Positions {
  const map: Positions = new Map();
  terms.split(" ").forEach((term, i) => {
    const list = map.get(term);
    if (list) list.push(i);
    else map.set(term, [i]);
  });
  return map;
}

/** 1 when the words sit together, less when they are scattered, 0 when missing. */
function phrasePresence(phrase: Phrase, body: Positions): { presence: number; tf: number } {
  let tf = Infinity;
  for (const stem of phrase) {
    const at = body.get(stem);
    if (!at) return { presence: 0, tf: 0 };
    tf = Math.min(tf, at.length);
  }
  if (phrase.length === 1) return { presence: 1, tf };
  let window = Infinity;
  for (const start of body.get(phrase[0]) ?? []) {
    let low = start;
    let high = start;
    for (const stem of phrase.slice(1)) {
      const nearest = (body.get(stem) ?? []).reduce((a, b) => (Math.abs(b - start) < Math.abs(a - start) ? b : a));
      low = Math.min(low, nearest);
      high = Math.max(high, nearest);
    }
    window = Math.min(window, high - low + 1);
  }
  return { presence: window <= phrase.length + 2 ? 1 : window <= 14 ? 0.6 : 0.4, tf };
}

/** Position of the article in the topic's list, counted across its laws. */
function rankIn(unit: Unit, row: PassageRow): number {
  let offset = 0;
  for (const [slug, keys] of Object.entries(unit.articles)) {
    if (slug === row.slug) {
      const index = keys.indexOf(row.articleKey);
      return index < 0 ? -1 : offset + index;
    }
    offset += keys.length;
  }
  return -1;
}

function scorePassage(row: PassageRow, units: Unit[], importance: Map<Unit, number>, average: number) {
  const body = positionsOf(row.terms);
  const head = positionsOf(row.headTerms);
  const gloss = row.glossTerms ? positionsOf(row.glossTerms) : null;
  const length = row.terms ? row.terms.split(" ").length : 1;
  const norm = 1 - B + B * (length / average);

  let score = 0;
  let covered = 0;
  let possible = 0;
  let matched = 0;
  for (const unit of units) {
    const weight = importance.get(unit) ?? 0;
    let presence = 0;
    let gain = 0;
    for (const phrase of unit.phrases[row.lang]) {
      const inBody = phrasePresence(phrase, body);
      if (inBody.presence) {
        const saturated = (inBody.tf * (K1 + 1)) / (inBody.tf + K1 * norm);
        // Longer phrases are stronger evidence than a single word.
        const value = inBody.presence * saturated * (1 + 0.18 * (phrase.length - 1));
        if (value > gain) gain = value;
        if (inBody.presence > presence) presence = inBody.presence;
      } else if (phrase.every((stem) => head.has(stem))) {
        gain = Math.max(gain, 0.45);
        presence = Math.max(presence, 0.5);
      }
    }
    if (gloss) {
      for (const phrase of unit.phrases.en) {
        const inGloss = phrasePresence(phrase, gloss);
        gain = Math.max(gain, inGloss.presence * (1.25 + 0.2 * (phrase.length - 1)));
        presence = Math.max(presence, inGloss.presence);
      }
    }
    const rank = rankIn(unit, row);
    if (rank >= 0) {
      // The index is compiled by hand, so its order outweighs word counts.
      gain = gain * 0.4 + 3.4 - 0.55 * Math.min(rank, 4);
      presence = 1;
    }
    score += weight * gain;
    if (unit.kind !== "aspect") {
      covered += weight * presence;
      possible += weight;
      if (presence > 0) matched++;
    }
  }
  return { score, coverage: possible ? covered / possible : 0, matched };
}

/* ------------------------------------------------------ Choosing a version */

const ORDER: Record<QuestionLanguage, Lang[]> = {
  fr: ["fr", "en", "ar"],
  en: ["en", "fr", "ar"],
  ar: ["ar", "fr", "en"],
  darja: ["ar", "fr", "en"],
};

/** The reader's language first, unless that wording has been replaced since. */
export function chooseSide(hit: Hit, language: QuestionLanguage): PassageRow {
  const order = ORDER[language].filter((lang) => hit.sides[lang]);
  const current = order.find((lang) => !hit.sides[lang]?.staleSince);
  return hit.sides[current ?? order[0]] as PassageRow;
}
