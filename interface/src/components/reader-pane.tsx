"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { LawText, locate } from "@/components/law-text";
import { usePreferences } from "@/components/providers";
import { api } from "@/lib/client";
import { dirOf } from "@/lib/i18n";
import type { Article, ArticleSide, Citation, Lang } from "@/lib/types";

interface Page {
  articles: Article[];
  hasBefore: boolean;
  hasAfter: boolean;
}

/** Notes such as "Amended by Law 18-09". */
export function useAmendmentNote() {
  const { t } = usePreferences();
  return (side: ArticleSide): string | null => {
    const laws = side.amendedBy?.map((law) => t.reader.law(law)).join(", ");
    if (side.status === "new") return laws ? t.reader.added(laws) : t.reader.addedPlain;
    if (side.status === "modified") return laws ? t.reader.amended(laws) : t.reader.amendedPlain;
    return null;
  };
}

/** The cited article inside its law, with its neighbours. */
export function ReaderPane({ citation: c, onClose }: { citation: Citation; onClose: () => void }) {
  const { t, locale } = usePreferences();
  const note = useAmendmentNote();
  const [page, setPage] = useState<Page | null>(null);
  const [failed, setFailed] = useState(false);
  const [lang, setLang] = useState<Lang>(c.lang);
  const scroller = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement>(null);
  const base = `/api/documents/${c.document_slug}/articles`;

  useEffect(() => {
    let live = true;
    api<Page>(`${base}?around=${encodeURIComponent(c.article_key)}&before=1&after=7`)
      .then((data) => live && setPage(data))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [base, c.article_key]);

  // Bring the cited article to the top once it is on screen.
  const shown = page !== null;
  useEffect(() => {
    if (shown && scroller.current && target.current) scroller.current.scrollTop = target.current.offsetTop - 18;
  }, [shown, lang]);

  const more = async (direction: "before" | "after") => {
    if (!page) return;
    const first = page.articles[0].ordinal;
    const last = page.articles[page.articles.length - 1].ordinal;
    const from = direction === "before" ? Math.max(0, first - 6) : last + 1;
    const limit = direction === "before" ? first - from : 8;
    const data = await api<Page>(`${base}?from=${from}&limit=${limit}`).catch(() => null);
    if (!data) return;
    const box = scroller.current;
    const height = box?.scrollHeight ?? 0;
    setPage(
      direction === "before"
        ? { articles: [...data.articles, ...page.articles], hasBefore: data.hasBefore, hasAfter: page.hasAfter }
        : { articles: [...page.articles, ...data.articles], hasBefore: page.hasBefore, hasAfter: data.hasAfter },
    );
    // Keep the reading position when text is added above.
    if (direction === "before") requestAnimationFrame(() => box && (box.scrollTop += box.scrollHeight - height));
  };

  const present = new Set(page?.articles.flatMap((article) => Object.keys(article.sides) as Lang[]) ?? [c.lang]);
  const languages = (["fr", "ar", "en"] as const).filter((code) => present.has(code));
  const quotes = c.highlights.map(([from, to]) => c.text.slice(from, to));
  let section = "";

  return (
    <section aria-label={t.reader.title} className="flex h-full min-h-0 flex-col bg-page" style={{ "--c": c.color } as CSSProperties}>
      <header className="shrink-0 px-5 pb-3.5 pt-3 text-white lg:px-7" style={{ background: c.color }}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-law text-[1.5rem] font-semibold leading-tight" lang={locale}>
            {c.document_title[locale]}
          </h2>
          <button type="button" onClick={onClose} aria-label={t.close} title={t.close} className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-white/15 focus-visible:outline-white">
            <Icon name="close" />
          </button>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[0.875rem]">
          {c.document_kind === "upload" ? (
            <span />
          ) : (
            <Link href={`/library/${c.document_slug}?at=${c.article_key}`} className="underline decoration-white/50 underline-offset-4 hover:decoration-white">
              {t.reader.full}
            </Link>
          )}
          {languages.length > 1 && (
            <span className="inline-flex rounded-lg bg-black/20 p-[3px]" role="group">
              {languages.map((code) => (
                <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)} className="min-h-8 rounded-md px-3 text-[0.8125rem] font-medium aria-pressed:bg-white aria-pressed:text-[#11221a]">
                  {t.languages[code]}
                </button>
              ))}
            </span>
          )}
        </div>
      </header>

      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[35vh] pt-4 lg:px-7">
        {!page && !failed && <p className="py-6 text-ink-3">{t.reader.loading}…</p>}
        {failed && <p className="py-6 text-danger">{t.reader.failed}</p>}
        {page?.hasBefore && (
          <button type="button" className="link mb-3 inline-flex min-h-10 items-center gap-1.5 text-[0.875rem]" onClick={() => more("before")}>
            <Icon name="up" size={16} />
            {t.reader.earlier}
          </button>
        )}
        {page?.articles.map((article) => {
          const side = article.sides[lang];
          const active = article.key === c.article_key;
          const heading = side?.heading.at(-1) ?? "";
          const newSection = heading && heading !== section;
          if (heading) section = heading;
          const label = side?.label ?? Object.values(article.sides)[0]?.label ?? article.key;
          const amendment = side?.amendedBy ? note(side) : null;
          return (
            <article key={article.key} ref={active ? target : undefined} className="pb-6">
              {newSection && (
                <h3 lang={lang} dir={dirOf(lang)} className="mb-4 mt-2 font-semibold leading-snug">
                  {heading}
                </h3>
              )}
              <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1" dir={dirOf(lang)}>
                {active ? (
                  <span className="tab -ms-5 lg:-ms-7">
                    <bdi>{label}</bdi>
                  </span>
                ) : (
                  <span className="cloth-text font-semibold">
                    <bdi>{label}</bdi>
                  </span>
                )}
                {amendment && <span dir="auto" className="text-[0.8125rem] text-ink-3">{amendment}</span>}
              </div>
              {side?.status === "repealed" ? (
                <p className="text-ink-3">{t.reader.repealed}</p>
              ) : side ? (
                <LawText text={side.text} lang={lang} highlights={active ? locate(side.text, quotes) : []} className={active ? "" : "text-ink-2"} />
              ) : (
                <p className="text-ink-3">{t.reader.missing(lang)}</p>
              )}
              {side?.staleSince && <p className="mt-2 text-[0.875rem] text-danger">{t.thread.stale(side.staleSince)}</p>}
            </article>
          );
        })}
        {page?.hasAfter && (
          <button type="button" className="link inline-flex min-h-10 items-center gap-1.5 text-[0.875rem]" onClick={() => more("after")}>
            <Icon name="down" size={16} />
            {t.reader.later}
          </button>
        )}
      </div>
    </section>
  );
}
