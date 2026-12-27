import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations, documents, messages, passages } from "@/db/schema";
import { ensureCorpus } from "@/lib/corpus";
import { askGeminiForJson, geminiEnabled, streamGemini } from "@/lib/llm/gemini";
import { buildExcerpt, hasFigure } from "@/lib/search/excerpt";
import { nearestTopics, type NearTopic } from "@/lib/search/meaning";
import { analyzeQuestion, unitFromTerms, withContext, type Analysis } from "@/lib/search/query";
import { chooseSide, retrieve, type Hit } from "@/lib/search/retrieve";
import { suggestTopics } from "@/lib/search/suggest";
import { relatedTopics } from "@/lib/search/topics";
import { englishSummary } from "@/lib/summaries";
import { queryLegalAI } from "@/lib/legalai-client";
import type { AskEvent, ChatMessage, Citation, Lang, Locale, QuestionLanguage } from "@/lib/types";

export interface AskInput {
  question: string;
  visitorId: string;
  locale: Locale;
  conversationId?: string | null;
  documentIds?: string[];
}

/** Sentences written by the app itself, in the language of the question. */
const PHRASES: Record<QuestionLanguage, { lead: string; none: string; closest: string; empty: string; outdated: string }> = {
  en: {
    lead: "What the law says:",
    none: "None of these texts answers this question.",
    closest: "The closest articles are below. They may not apply to your case.",
    empty: "Describe a situation or a subject, for example: how many days of annual leave do I get?",
    outdated: "wording since amended",
  },
  fr: {
    lead: "Ce que dit la loi :",
    none: "Aucun de ces textes ne répond à cette question.",
    closest: "Voici les articles les plus proches. Ils ne s’appliquent peut-être pas à votre cas.",
    empty: "Décrivez une situation ou un sujet, par exemple : à combien de jours de congé annuel ai-je droit ?",
    outdated: "rédaction modifiée depuis",
  },
  ar: {
    lead: "ما ينص عليه القانون:",
    none: "لا يجيب أي من هذه النصوص عن هذا السؤال.",
    closest: "إليك أقرب المواد، وقد لا تنطبق على حالتك.",
    empty: "صف حالة أو موضوعا، مثلا: كم مدة العطلة السنوية؟",
    outdated: "صياغة عُدّلت لاحقا",
  },
  darja: {
    lead: "واش يقول القانون:",
    none: "ما كان حتى نص من هاد النصوص يجاوب على هاد السؤال.",
    closest: "هادو أقرب المواد، يقدر ما يخصوش الحالة تاعك.",
    empty: "قولنا الموضوع ولا الحالة، مثلا: شحال من نهار كونجي عندي في العام؟",
    outdated: "الصياغة تبدلت من بعد",
  },
};

const LANGUAGE_NAMES: Record<QuestionLanguage, string> = {
  en: "English",
  fr: "French",
  ar: "Modern Standard Arabic",
  darja: "simple Arabic that an Algerian Darja speaker reads easily, in Arabic script",
};

const LOCALE_OF: Record<QuestionLanguage, Locale> = { en: "en", fr: "fr", ar: "ar", darja: "ar" };

export function toCitation(hit: Hit, language: QuestionLanguage, analysis: Analysis, n: number, max: number): Citation {
  const side = chooseSide(hit, language);
  const excerpt = buildExcerpt(side.content, side.lang, analysis.units, max);
  const other = (["fr", "ar", "en"] as Lang[]).find((lang) => lang !== side.lang && hit.sides[lang]) ?? null;
  return {
    title: side.title[LOCALE_OF[language]],
    article_number: side.articleNumber,
    snippet: excerpt.snippet,
    n,
    passage_id: side.id,
    document_id: side.documentId,
    document_slug: side.slug,
    document_kind: side.kind,
    color: side.color,
    document_title: side.title,
    cite: side.cite,
    label: side.label,
    article_key: side.articleKey,
    lang: side.lang,
    heading: side.heading,
    text: excerpt.text,
    highlights: excerpt.highlights,
    cut_start: excerpt.cutStart,
    cut_end: excerpt.cutEnd,
    page: side.page,
    status: side.status,
    stale_since: side.staleSince,
    amended_by: side.amendedBy,
    as_of: side.asOf,
    other_lang: other,
    summary_en: englishSummary(side.slug, side.articleKey),
    score: Math.round(hit.score * 100) / 100,
  };
}

/** "How long", "how much", "at what age": the answer should contain a number. */
const wantsFigure = (analysis: Analysis) => analysis.units.some((unit) => unit.kind === "aspect" && unit.numeric);

/** Decides whether the best article is good enough to be called an answer. */
export function isSupported(hits: Hit[], analysis: Analysis, scoped = false): boolean {
  const top = hits[0];
  if (!top) return false;
  if (top.direct) return true;
  const ease = scoped ? 0.75 : 1;
  // A recognised subject is strong evidence.
  if (analysis.topics.length) return top.coverage >= 0.36 * ease;
  // One or two words that are not a question are a search: show what matches.
  if (analysis.words <= 2 && !analysis.isQuestion) return top.coverage >= 0.62 * ease;
  // Otherwise one shared word proves nothing. Most of the question must be there.
  const ideas = analysis.units.filter((unit) => unit.kind !== "aspect").length;
  return top.matched >= (scoped ? 1 : 2) && top.coverage >= (ideas <= 2 ? 0.62 : 0.78) * ease;
}

/** Below this, a question and a subject merely share a language. */
const PLAUSIBLE = 0.52;

/**
 * Looks for articles by wording. When the match is weak, meaning can confirm it,
 * but never replace it: tested on its own, it picks the wrong subject about half
 * the time. Its other guesses are offered to the reader as suggestions.
 */
export async function findAnswer(
  analysis: Analysis,
  near: NearTopic[],
  where: { visitorId: string | null; documentIds?: string[] },
): Promise<{ analysis: Analysis; hits: Hit[] }> {
  const hits = await retrieve({ analysis, ...where });
  const [best] = near;
  const confirmed = best && best.score >= PLAUSIBLE && analysis.topics.includes(best.id);
  if (!confirmed || where.documentIds?.length || isSupported(hits, analysis)) return { analysis, hits };
  if (analysis.units.some((unit) => unit.kind === "outside")) return { analysis, hits };
  // The leftover words are ordinary speech, not something the law would contain.
  const focused = { ...analysis, units: analysis.units.filter((unit) => unit.kind !== "word") };
  return { analysis: focused, hits: await retrieve({ analysis: focused, ...where }) };
}

/** Subjects to offer when no answer is certain. */
export function likelyTopics(question: string, near: NearTopic[]): string[] {
  const byMeaning = near.filter((topic) => topic.score >= PLAUSIBLE).map((topic) => topic.id);
  // A shared word only counts when the meaning is not far off either.
  const byWords = suggestTopics(question).filter((id) => near.some((topic) => topic.id === id));
  return [...new Set([...byMeaning, ...byWords])].slice(0, 3);
}

export function selectHits(hits: Hit[], count: number): Hit[] {
  const top = hits[0];
  if (!top) return [];
  if (top.direct) return hits.slice(0, count);
  return hits.filter((hit) => hit.score >= top.score * 0.5 && hit.coverage >= top.coverage * 0.55).slice(0, count);
}

/* ------------------------------------------------------------ Written mode */

const NO_ANSWER = "NO_ANSWER";

function systemPrompt(language: QuestionLanguage): string {
  return [
    "You answer questions about Algerian law for members of the public, using only the numbered passages you are given.",
    `Write in ${LANGUAGE_NAMES[language]}.`,
    "Rules:",
    "1. Use nothing but the passages. Do not add facts, article numbers or figures from memory.",
    `2. If the passages do not answer the question, reply with exactly ${NO_ANSWER} and nothing else.`,
    "3. Start with the direct answer in one or two sentences. Then give only the conditions and exceptions that matter.",
    "4. After each statement, cite its passage in square brackets, like [1] or [2][3].",
    "5. If a passage is marked OUTDATED, say that its wording has since been amended.",
    "6. Stay under 170 words. Use short paragraphs, or lines starting with a hyphen for lists. No headings, no bold, no Markdown.",
    "7. Explain what the law says. Do not tell the person what to do and do not predict a court decision.",
  ].join("\n");
}

function userPrompt(question: string, citations: Citation[], full: Map<number, string>, previous: string | null): string {
  const passages = citations
    .map((c) => {
      const flags = [c.lang === "ar" ? "Arabic" : c.lang === "fr" ? "French" : "English", c.stale_since ? "OUTDATED" : ""];
      return `[${c.n}] ${c.cite.fr}, ${c.label} (${flags.filter(Boolean).join(", ")})\n${(full.get(c.passage_id) ?? c.text).slice(0, 2600)}`;
    })
    .join("\n\n");
  return `${previous ? `Previous question: ${previous}\n\n` : ""}Passages:\n\n${passages}\n\nQuestion: ${question}`;
}

async function expandQuestion(question: string): Promise<Partial<Record<Lang, string[]>> | null> {
  return askGeminiForJson<Partial<Record<Lang, string[]>>>({
    system:
      'You translate questions into search terms for Algerian legislation. Reply with JSON: {"fr": string[], "ar": string[]}. Give 3 to 6 short legal terms per language, as they would appear in the text of the law.',
    user: question,
    maxTokens: 1024,
  }).catch(() => null);
}

/** Keeps only the passages the answer cites and renumbers them in reading order. */
function renumber(text: string, citations: Citation[]): { text: string; citations: Citation[] } {
  const order: number[] = [];
  for (const [, n] of text.matchAll(/\[(\d{1,2})\]/g)) {
    const value = Number(n);
    if (citations.some((c) => c.n === value) && !order.includes(value)) order.push(value);
  }
  if (!order.length) return { text, citations };
  return {
    text: text.replace(/\[(\d{1,2})\]/g, (match, n: string) => {
      const index = order.indexOf(Number(n));
      return index < 0 ? "" : `[${index + 1}]`;
    }),
    citations: order.map((n, i) => ({ ...(citations.find((c) => c.n === n) as Citation), n: i + 1 })),
  };
}

function quoteReply(citations: Citation[], language: QuestionLanguage): string {
  const phrases = PHRASES[language];
  const locale = LOCALE_OF[language];
  const lines = citations.map((c) => {
    const note = c.stale_since ? ` (${phrases.outdated})` : "";
    const quote = c.lang === "en" ? `“${c.snippet}”` : `« ${c.snippet} »`;
    const summary = language === "en" && c.summary_en ? `${c.summary_en} ` : "";
    return `${c.cite[locale]}, ${c.label}${note}: ${summary}${quote}`;
  });
  return [phrases.lead, ...lines].join("\n");
}

/* ------------------------------------------------------------ Orchestration */

async function openConversation(input: AskInput): Promise<{ id: string; title: string; previous: string | null }> {
  if (input.conversationId) {
    const [found] = await db
      .select({ id: conversations.id, title: conversations.title })
      .from(conversations)
      .where(and(eq(conversations.id, input.conversationId), eq(conversations.visitorId, input.visitorId)));
    if (found) {
      const [last] = await db
        .select({ content: messages.content })
        .from(messages)
        .where(and(eq(messages.conversationId, found.id), eq(messages.role, "user")))
        .orderBy(desc(messages.createdAt))
        .limit(1);
      return { ...found, previous: last?.content ?? null };
    }
  }
  const flat = input.question.replace(/\s+/g, " ").trim();
  const title = flat.length > 90 ? `${flat.slice(0, 88).trimEnd()}…` : flat;
  const [created] = await db
    .insert(conversations)
    .values({ visitorId: input.visitorId, title })
    .returning({ id: conversations.id });
  return { id: created.id, title, previous: null };
}

export async function ask(input: AskInput, emit: (event: AskEvent) => void = () => {}): Promise<ChatMessage & { conversationId: string }> {
  await ensureCorpus();
  const conversation = await openConversation(input);
  let analysis = withContext(
    analyzeQuestion(input.question, input.locale),
    input.question,
    conversation.previous,
  );
  const { language } = analysis;
  const phrases = PHRASES[language];
  emit({ type: "start", conversationId: conversation.id, title: conversation.title, language });

  await db.insert(messages).values({ conversationId: conversation.id, role: "user", content: input.question, language });

  if (process.env.LEGALAI_API_URL && !input.documentIds?.length) {
    const result = await askFastApi(input.question, input.visitorId, language, analysis, conversation, emit);
    return { ...result, conversationId: conversation.id };
  }

  const scoped = Boolean(input.documentIds?.length);
  const near = await nearestTopics(input.question, 8);
  let hits: Hit[];
  ({ analysis, hits } = await findAnswer(analysis, near, { visitorId: input.visitorId, documentIds: input.documentIds }));

  if (geminiEnabled() && !hits[0]?.direct && (hits[0]?.coverage ?? 0) < 0.8) {
    const terms = await expandQuestion(input.question);
    if (terms && (terms.fr?.length || terms.ar?.length)) {
      const loose = analysis.units.filter((unit) => unit.kind !== "word");
      analysis = { ...analysis, units: [...loose, unitFromTerms("expanded", terms)] };
      hits = await retrieve({ analysis, visitorId: input.visitorId, documentIds: input.documentIds });
    }
  }

  let engine: ChatMessage["engine"] = "quotes";
  let abstained = !isSupported(hits, analysis, scoped);
  let citations: Citation[] = [];
  let reply = "";

  if (!abstained && geminiEnabled()) {
    const pool = selectHits(hits, 6);
    const drafts = pool.map((hit, i) => toCitation(hit, language, analysis, i + 1, 900));
    const full = new Map(pool.map((hit) => [chooseSide(hit, language).id, chooseSide(hit, language).content]));
    try {
      emit({ type: "sources", citations: drafts });
      let text = "";
      let sent = 0;
      for await (const piece of streamGemini({
        system: systemPrompt(language),
        user: userPrompt(input.question, drafts, full, conversation.previous),
      })) {
        text += piece;
        // Hold back the first characters in case the model is declining to answer.
        if (text.length > NO_ANSWER.length + 2 && !text.trimStart().startsWith(NO_ANSWER)) {
          emit({ type: "delta", text: text.slice(sent) });
          sent = text.length;
        }
      }
      text = text.trim();
      if (!text) throw new Error("Gemini returned no text");
      if (text.startsWith(NO_ANSWER)) abstained = true;
      else {
        const final = renumber(text, drafts);
        reply = final.text;
        citations = final.citations;
        engine = "gemini";
      }
    } catch (error) {
      console.error("Written answer failed, quoting the articles instead.", error);
      reply = "";
    }
  }

  if (abstained) {
    // Without a recognised subject, "closest" articles are noise. Nothing in them is marked.
    const closest = analysis.topics.length ? hits.filter((hit) => hit.coverage > 0.15).slice(0, 3) : [];
    citations = closest.map((hit, i) => ({ ...toCitation(hit, language, analysis, i + 1, 420), highlights: [] }));
    const hasSubject = analysis.units.length > 0 || analysis.articleRefs.length > 0;
    reply = hasSubject ? [phrases.none, closest.length ? phrases.closest : ""].filter(Boolean).join(" ") : phrases.empty;
  } else if (!reply) {
    citations = selectHits(hits, 4).map((hit, i) => toCitation(hit, language, analysis, i + 1, i === 0 ? 1100 : 620));
    reply = quoteReply(citations, language);
  }

  const [saved] = await db
    .insert(messages)
    .values({
      conversationId: conversation.id,
      role: "assistant",
      content: reply,
      language,
      abstained,
      engine,
      citations,
      caveat: !abstained && wantsFigure(analysis) && !citations.some((c) => hasFigure(c.text)) ? "no_figure" : null,
      // Suggested subjects belong to the laws, so they make no sense inside one chosen text.
      related: scoped ? [] : abstained ? likelyTopics(input.question, near) : relatedTopics(analysis.topics),
    })
    .returning();
  await db.update(conversations).set({ updatedAt: sql`now()` }).where(eq(conversations.id, conversation.id));

  const message = toChatMessage(saved);
  emit({ type: "done", message });
  return { ...message, conversationId: conversation.id };
}

async function askFastApi(
  question: string,
  visitorId: string,
  language: QuestionLanguage,
  analysis: Analysis,
  conversation: { id: string; title: string; previous: string | null },
  emit: (event: AskEvent) => void,
): Promise<ChatMessage> {
  const payload = await queryLegalAI(question);

  const citations: Citation[] = [];
  for (const [index, source] of payload.citations.entries()) {
    const split = source.chunk_id.lastIndexOf(":");
    if (split < 0) throw new Error(`Backend citation has invalid passage identity: ${source.chunk_id}`);
    const documentId = source.chunk_id.slice(0, split);
    const passageId = Number(source.chunk_id.slice(split + 1));
    const [row] = await db
      .select({ document: documents, passage: passages })
      .from(passages)
      .innerJoin(documents, eq(passages.documentId, documents.id))
      .where(and(eq(documents.id, documentId), eq(passages.id, passageId), or(isNull(documents.ownerId), eq(documents.ownerId, visitorId))));
    if (!row) throw new Error(`Backend citation does not map to a visible PostgreSQL passage (${source.chunk_id}).`);
    const p = row.passage;
    const d = row.document;
    const excerpt = buildExcerpt(p.content, p.lang, analysis.units, 1100);
    citations.push({
      title: d.title[LOCALE_OF[language]], article_number: p.articleNumber, snippet: excerpt.snippet,
      n: index + 1, passage_id: p.id, document_id: d.id, document_slug: d.slug, document_kind: d.kind,
      color: d.color, document_title: d.title, cite: d.cite, label: p.label, article_key: p.articleKey,
      lang: p.lang, heading: p.heading, text: excerpt.text, highlights: excerpt.highlights,
      cut_start: excerpt.cutStart, cut_end: excerpt.cutEnd, page: p.page, status: p.status,
      stale_since: p.staleSince, amended_by: p.amendedBy, as_of: d.asOf, other_lang: null,
      summary_en: englishSummary(d.slug, p.articleKey), score: source.score,
    });
  }
  const abstained = payload.abstained;
  const engine: ChatMessage["engine"] = payload.generator === "gemini" ? "gemini" : "quotes";
  const [saved] = await db.insert(messages).values({
    conversationId: conversation.id, role: "assistant", content: payload.answer, language,
    abstained, engine, citations, related: [], caveat: null,
  }).returning();
  await db.update(conversations).set({ updatedAt: sql`now()` }).where(eq(conversations.id, conversation.id));
  const message = toChatMessage(saved);
  emit({ type: "sources", citations });
  emit({ type: "delta", text: message.content });
  emit({ type: "done", message });
  return message;
}

export function toChatMessage(row: typeof messages.$inferSelect): ChatMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    language: row.language,
    abstained: row.abstained,
    engine: row.engine,
    citations: row.citations,
    related: row.related,
    caveat: row.caveat,
    feedback: row.feedback,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function loadConversation(id: string, visitorId: string) {
  await ensureCorpus();
  const [found] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.visitorId, visitorId)));
  if (!found) return null;
  const rows = await db.select().from(messages).where(eq(messages.conversationId, id)).orderBy(asc(messages.createdAt));
  return {
    id: found.id,
    title: found.title,
    updatedAt: found.updatedAt.toISOString(),
    messages: rows.map(toChatMessage),
  };
}
