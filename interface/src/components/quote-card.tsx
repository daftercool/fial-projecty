"use client";

import { useState, type CSSProperties } from "react";
import { LawText } from "@/components/law-text";
import { usePreferences } from "@/components/providers";
import { api } from "@/lib/client";
import { formatDate } from "@/lib/i18n";
import type { Article, ArticleSide, Citation, Lang, QuestionLanguage } from "@/lib/types";

interface QuoteCardProps {
  citation: Citation;
  asked: QuestionLanguage | null;
  open: boolean;
  onOpen: () => void;
}

/** One article, quoted. The tab carries its number in the colour of its law. */
export function QuoteCard({ citation: c, asked, open, onOpen }: QuoteCardProps) {
  const { t, locale } = usePreferences();
  const [other, setOther] = useState<{ lang: Lang; side: ArticleSide } | null>(null);
  const [showOther, setShowOther] = useState(false);

  const toggle = async () => {
    if (showOther) return setShowOther(false);
    if (!other && c.other_lang) {
      const lang = c.other_lang;
      const { articles } = await api<{ articles: Article[] }>(
        `/api/documents/${c.document_slug}/articles?around=${encodeURIComponent(c.article_key)}&before=0&after=0`,
      ).catch(() => ({ articles: [] }));
      const side = articles[0]?.sides[lang];
      if (!side) return;
      setOther({ lang, side });
    }
    setShowOther(true);
  };

  const wanted: Lang = asked === "ar" || asked === "darja" ? "ar" : "fr";
  const replaced = c.other_lang && c.lang !== wanted && c.other_lang === wanted ? c.amended_by?.at(-1) : null;
  const current = showOther && other ? other : null;
  const stale = current ? current.side.staleSince : c.stale_since;
  const upload = c.document_kind === "upload";

  return (
    <article className="quote settle" data-open={open || undefined} style={{ "--c": c.color } as CSSProperties}>
      <header className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button type="button" className="tab" onClick={onOpen} aria-label={`${t.thread.context}: ${c.label}`}>
          <bdi>{c.article_number ?? c.label}</bdi>
        </button>
        <span className="font-semibold">
          <bdi>{c.document_title[locale]}</bdi>
        </span>
        {!upload && c.cite[locale] !== c.document_title[locale] && (
          <span className="text-[0.875rem] text-ink-3">
            <bdi>{c.cite[locale]}</bdi>
          </span>
        )}
        {c.page && <span className="text-[0.875rem] text-ink-3">{t.thread.page(c.page)}</span>}
        {c.as_of && <span className="text-[0.8125rem] text-ink-3 sm:ms-auto">{t.asOf(formatDate(c.as_of, locale))}</span>}
      </header>

      {asked === "en" && c.summary_en && (
        <div lang="en" dir="ltr" className="mb-4">
          <p className="max-w-[60ch] text-[1.125rem] font-[450] leading-[1.5]">{c.summary_en}</p>
          <p className="mt-2 text-[0.8125rem] text-ink-3">{t.thread.summary}</p>
        </div>
      )}
      {current ? (
        <LawText text={current.side.text} lang={current.lang} />
      ) : (
        <LawText text={c.text} lang={c.lang} highlights={c.highlights} cutStart={c.cut_start} cutEnd={c.cut_end} />
      )}

      {(stale || (replaced && !showOther)) && (
        <p className="mt-3 text-[0.875rem] text-danger">
          {stale ? t.thread.stale(stale) : t.thread.chosen(replaced as string, c.lang)}
          {stale && c.other_lang && !current && ` ${t.thread.currentIn[c.other_lang]}`}
        </p>
      )}

      <footer className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.875rem]">
        <button type="button" className="link min-h-9" onClick={onOpen}>
          {t.thread.context}
        </button>
        {c.other_lang && (
          <button type="button" className="link min-h-9" onClick={toggle}>
            {t.thread.showIn[showOther ? c.lang : c.other_lang]}
          </button>
        )}
      </footer>
    </article>
  );
}
