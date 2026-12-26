"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { QuoteCard } from "@/components/quote-card";
import { MiniShelf } from "@/components/shelf";
import { api } from "@/lib/client";
import { dirOf, formatDate } from "@/lib/i18n";
import { TOPIC_BY_ID } from "@/lib/search/topics";
import type { ChatMessage, Citation, DocumentSummary, QuestionLanguage } from "@/lib/types";

export interface Turn {
  key: string;
  question: string;
  language: QuestionLanguage | null;
  answer: ChatMessage | null;
  /** What has arrived so far, while the answer is being written. */
  draft: { citations: Citation[]; text: string } | null;
  error: string | null;
}

interface TurnViewProps {
  turn: Turn;
  documents: DocumentSummary[];
  searched: number;
  openId: number | null;
  onOpen: (citation: Citation) => void;
  onAsk: (question: string) => void;
  onRetry: () => void;
}

export function TurnView({ turn, documents, searched, openId, onOpen, onAsk, onRetry }: TurnViewProps) {
  const { t } = usePreferences();
  const { answer, draft, error } = turn;
  const pending = !answer && !error;
  const citations = answer?.citations ?? draft?.citations ?? [];
  const cited = new Set(answer?.abstained ? [] : citations.map((citation) => citation.document_id));
  const written = answer?.engine === "gemini" ? answer.content : draft?.text;

  let status = t.thread.searching(searched);
  if (draft) status = t.thread.writing;
  if (answer) status = answer.abstained ? t.thread.nothing : t.thread.found(citations.length, cited.size);
  if (error) status = t.thread.failed;

  return (
    <section className="pb-12 pt-7">
      <h2 dir="auto" className="text-balance text-[1.5rem] font-semibold leading-[1.3] tracking-[-0.015em]">
        {turn.question}
      </h2>
      <div className="mb-5 mt-3 flex items-end gap-3" role="status">
        <MiniShelf documents={documents} cited={cited} busy={pending && !draft} />
        <p className="text-[0.875rem] text-ink-2">
          {status}
          {pending && "…"}
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-page p-5">
          <p>{error}</p>
          <button type="button" className="btn btn-quiet mt-4" onClick={onRetry}>
            {t.thread.retry}
          </button>
        </div>
      )}

      {written && (
        <div className="settle mb-7">
          <WrittenAnswer text={written} citations={citations} language={turn.language} onOpen={onOpen} />
          {answer && <p className="mt-3 text-[0.8125rem] text-ink-3">{t.thread.written}</p>}
        </div>
      )}
      {answer?.abstained && (
        <p dir={dirOf(answer.language === "ar" || answer.language === "darja" ? "ar" : "fr")} className="settle mb-6 me-auto max-w-[62ch] text-[1.0625rem]">
          {answer.content}
        </p>
      )}
      {answer?.abstained && <Topics label={t.thread.perhaps} ids={answer.related} onAsk={onAsk} prominent />}
      {answer?.caveat === "no_figure" && <p className="settle mb-5 text-ink-2">{t.thread.noFigure(citations.length)}</p>}

      {citations.length > 0 && (
        <div className="space-y-4 ps-3">
          {citations.map((citation) => (
            <QuoteCard
              key={`${citation.passage_id}-${citation.n}`}
              citation={citation}
              asked={turn.language}
              open={openId === citation.passage_id}
              onOpen={() => onOpen(citation)}
            />
          ))}
        </div>
      )}

      {answer?.abstained && !citations.length && (
        <p className="settle mt-7 max-w-[62ch] text-[0.875rem] text-ink-3">
          {t.thread.covers} <Link href="/topics" className="link">{t.thread.browse}</Link>
        </p>
      )}
      {answer && <AnswerActions turn={turn} answer={answer} documents={documents} onAsk={onAsk} />}
    </section>
  );
}

/** Text written by the model. Its [1] markers become article tabs. */
function WrittenAnswer({ text, citations, language, onOpen }: { text: string; citations: Citation[]; language: QuestionLanguage | null; onOpen: (citation: Citation) => void }) {
  const dir = language === "ar" || language === "darja" ? "rtl" : "ltr";
  return (
    <div dir={dir} className="me-auto max-w-[66ch] space-y-3 text-[1.0625rem] leading-[1.75]">
      {text.split(/\n+/).filter(Boolean).map((line, i) => (
        <p key={i} className={/^[-•]/.test(line) ? "ps-4 -indent-4" : undefined}>
          {line.split(/(\[\d{1,2}\])/).map((part, j) => {
            const citation = citations.find((item) => `[${item.n}]` === part);
            if (!citation) return <Fragment key={j}>{/^\[\d{1,2}\]$/.test(part) ? "" : part}</Fragment>;
            return (
              <button
                key={j}
                type="button"
                onClick={() => onOpen(citation)}
                title={`${citation.cite.fr}, ${citation.label}`}
                className="mx-0.5 inline-block rounded-[3px] px-1.5 text-[0.8125rem] font-semibold leading-[1.45] text-white"
                style={{ background: citation.color }}
              >
                <bdi>{citation.article_number ?? citation.label}</bdi>
              </button>
            );
          })}
        </p>
      ))}
    </div>
  );
}

function AnswerActions({ turn, answer, documents, onAsk }: { turn: Turn; answer: ChatMessage; documents: DocumentSummary[]; onAsk: (question: string) => void }) {
  const { t, locale } = usePreferences();
  const [copied, setCopied] = useState(false);
  const [vote, setVote] = useState(answer.feedback);

  const copy = async () => {
    const quotes = answer.citations.map((c) => {
      const source = documents.find((document) => document.id === c.document_id)?.sources?.[c.lang]?.url;
      const date = c.as_of ? ` (${t.asOf(formatDate(c.as_of, locale))})` : "";
      return `${c.cite[locale]}, ${c.label}${date}\n${c.cut_start ? "[…] " : ""}${c.text}${c.cut_end ? " […]" : ""}${source ? `\n${source}` : ""}`;
    });
    const text = [turn.question, answer.engine === "gemini" || answer.abstained ? answer.content : "", ...quotes].filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard access was refused; the text can still be selected by hand.
    }
  };
  const rate = (value: 1 | -1) => {
    const next = vote === value ? 0 : value;
    setVote(next);
    api(`/api/messages/${answer.id}/feedback`, { method: "POST", body: JSON.stringify({ value: next }) }).catch(() => setVote(vote));
  };

  return (
    <div className="mt-5 space-y-6 ps-3">
      <div className="flex flex-wrap items-center gap-1">
        {answer.citations.length > 0 && (
          <button type="button" onClick={copy} className="-ms-2 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-[0.875rem] font-medium text-ink-2 hover:bg-desk-deep hover:text-ink">
            <Icon name={copied ? "check" : "copy"} size={18} />
            {copied ? t.thread.copied : t.thread.copy}
          </button>
        )}
        <button type="button" className="icon-btn aria-pressed:text-brand" aria-pressed={vote === 1} onClick={() => rate(1)} aria-label={t.thread.helpful} title={t.thread.helpful}>
          <Icon name="yes" size={18} fill={vote === 1 ? "currentColor" : "none"} />
        </button>
        <button type="button" className="icon-btn aria-pressed:text-danger" aria-pressed={vote === -1} onClick={() => rate(-1)} aria-label={t.thread.unhelpful} title={t.thread.unhelpful}>
          <Icon name="no" size={18} fill={vote === -1 ? "currentColor" : "none"} />
        </button>
        {vote !== 0 && vote !== answer.feedback && <span className="text-[0.8125rem] text-ink-3">{t.thread.thanks}</span>}
      </div>
      {!answer.abstained && <Topics label={t.thread.related} ids={answer.related} onAsk={onAsk} />}
    </div>
  );
}

/** Subjects to continue with, or to choose from when the question was unclear. */
function Topics({ label, ids, onAsk, prominent }: { label: string; ids: string[]; onAsk: (question: string) => void; prominent?: boolean }) {
  const { locale } = usePreferences();
  const topics = ids.flatMap((id) => TOPIC_BY_ID.get(id) ?? []);
  if (!topics.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-1 ${prominent ? "settle mb-7 gap-x-2.5 gap-y-2" : ""}`}>
      <span className={prominent ? "w-full font-medium" : "text-[0.875rem] text-ink-3"}>{label}</span>
      {topics.map((topic) => (
        <button key={topic.id} type="button" className={prominent ? "btn btn-quiet" : "link min-h-10"} onClick={() => onAsk(topic.name[locale])}>
          {topic.name[locale]}
        </button>
      ))}
    </div>
  );
}
