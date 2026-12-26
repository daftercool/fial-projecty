"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { useMedia } from "@/components/use-media";
import { Icon } from "@/components/icons";
import { LawText } from "@/components/law-text";
import { usePreferences } from "@/components/providers";
import { useAmendmentNote } from "@/components/reader-pane";
import { api } from "@/lib/client";
import { dirOf, formatDate, formatNumber } from "@/lib/i18n";
import type { OutlineEntry } from "@/lib/library";
import type { Article, DocumentSummary, Lang } from "@/lib/types";

type View = "both" | Lang;

export interface DocPage {
  document: DocumentSummary;
  articles: Article[];
  outline: OutlineEntry[];
  from: number;
  size: number;
  at: string | null;
  missing: boolean;
}

/** Turns section paths into one indented line per heading. */
function contentsOf(outline: OutlineEntry[], lang: "fr" | "ar") {
  const lines: { depth: number; text: string; key: string; ordinal: number }[] = [];
  let previous: string[] = [];
  for (const entry of outline) {
    const path = entry[lang] ?? entry.fr ?? entry.ar ?? [];
    path.forEach((text, depth) => {
      if (previous[depth] === text && previous.slice(0, depth).every((part, i) => part === path[i])) return;
      lines.push({ depth, text, key: entry.key, ordinal: entry.ordinal });
    });
    previous = path;
  }
  return lines;
}

export function DocReader(props: DocPage) {
  const { document: law, articles, outline, from, size, at, missing } = props;
  const { t, locale } = usePreferences();
  const router = useRouter();
  const [chosen, setChosen] = useState<View | null>(null);
  const [number, setNumber] = useState("");
  const bilingual = law.languages.includes("fr") && law.languages.includes("ar");
  const roomy = useMedia("(min-width: 768px)");
  const single: Lang = locale === "ar" ? "ar" : "fr";
  const preferred: View = bilingual ? (roomy ? "both" : single) : (law.languages[0] ?? "fr");
  const view: View = chosen === "both" && !roomy ? single : (chosen ?? preferred);
  const contents = contentsOf(outline, locale === "ar" ? "ar" : "fr");
  const upload = law.kind === "upload";
  const last = Math.min(from + size, law.articleCount);
  const active = contents.filter((line) => line.ordinal <= (articles.find((article) => article.key === at)?.ordinal ?? from)).at(-1);

  useEffect(() => {
    if (at) document.getElementById(`a-${at}`)?.scrollIntoView({ block: "start" });
  }, [at, view]);

  const go = (event: FormEvent) => {
    event.preventDefault();
    // Accepts "39", "469 bis 1" and "73-4".
    const match = number.trim().match(/^(\d+)\s*(?:-\s*(\d+)|(bis|ter|quater|مكرر)\s*(\d+)?)?$/i);
    if (!match) return;
    const [, base, dash, suffix, extra] = match;
    const order = !suffix ? 0 : /ter$/i.test(suffix) && !/quater/i.test(suffix) ? 2 : /quater/i.test(suffix) ? 3 : 1 + Number(extra ?? 0);
    router.push(`/library/${law.slug}?at=${dash ? `${base}-${dash}` : order ? `${base}-${order}` : base}`);
  };

  return (
    <main id="main" style={{ "--c": law.color } as CSSProperties}>
      <div className="text-white" style={{ background: law.color }}>
        <div className="mx-auto max-w-[1400px] px-5 pb-7 pt-7 lg:px-10">
          <div className="flex flex-wrap items-baseline gap-x-8 gap-y-1">
            <h1 lang={upload ? undefined : locale} dir="auto" className={`text-balance leading-[1.1] ${upload ? "text-3xl font-semibold" : "font-law text-[clamp(2.2rem,5vw,3.75rem)] font-semibold rtl:leading-[1.3]"}`}>
              {law.title[locale]}
            </h1>
            {!upload && (
              <span lang={locale === "ar" ? "fr" : "ar"} className="font-law text-[clamp(1.5rem,3vw,2.25rem)] opacity-90">
                {law.title[locale === "ar" ? "fr" : "ar"]}
              </span>
            )}
          </div>
          {law.reference && <p className="mt-3 max-w-[80ch]">{law.reference[locale]}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.875rem]">
            <Link href={`/?in=${law.slug}`} className="btn bg-white !text-[#11221a] hover:bg-white/85">
              {t.doc.ask}
            </Link>
            <span>{upload ? t.passages(law.passageCount) : t.articles(law.articleCount)}</span>
            {law.asOf && <span>{t.asOf(formatDate(law.asOf, locale))}</span>}
            {(["fr", "ar"] as const).map((lang) =>
              law.sources?.[lang] ? (
                <a key={lang} href={law.sources[lang].url} target="_blank" rel="noreferrer" title={law.sources[lang].name} className="underline decoration-white/50 underline-offset-4 hover:decoration-white">
                  {t.reader.source} ({t.languages[lang]})
                </a>
              ) : null,
            )}
          </div>
        </div>
      </div>

      <div className={`mx-auto max-w-[1400px] gap-x-12 px-5 pb-24 lg:px-10 ${contents.length > 1 ? "lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]" : ""}`}>
        {contents.length > 1 && (
          <aside className="no-print pt-6 lg:sticky lg:top-16 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:pb-8">
            <details open className="group lg:contents">
              <summary className="mb-2 flex items-center justify-between font-semibold lg:pointer-events-none">
                {t.doc.contents}
                <Icon name="down" size={18} className="transition-transform group-open:rotate-180 lg:hidden" />
              </summary>
              <ol className="max-h-72 overflow-y-auto border-s border-line lg:max-h-none lg:overflow-visible">
                {contents.map((line, i) => (
                  <li key={`${line.key}-${i}`}>
                    <Link
                      href={`/library/${law.slug}?at=${line.key}`}
                      aria-current={line === active ? "location" : undefined}
                      className="block py-1.5 pe-2 text-[0.8125rem] leading-snug text-ink-2 hover:text-ink aria-[current=location]:font-semibold aria-[current=location]:text-ink"
                      style={{ paddingInlineStart: `${0.9 + line.depth * 0.8}rem` }}
                    >
                      {line.text}
                    </Link>
                  </li>
                ))}
              </ol>
            </details>
          </aside>
        )}

        <div className="min-w-0">
          <div className="no-print sticky top-16 z-10 flex items-center justify-between gap-x-6 gap-y-2 bg-desk py-3 md:justify-start">
            {bilingual && (
              <div className="segment" role="group">
                {(["both", "fr", "ar"] as const).map((option) => (
                  <button key={option} type="button" aria-pressed={view === option} onClick={() => setChosen(option)} className={option === "both" ? "max-md:hidden" : ""}>
                    {option === "both" ? t.doc.both : option === "fr" ? t.doc.french : t.doc.arabic}
                  </button>
                ))}
              </div>
            )}
            {!upload && (
              <form onSubmit={go} className="flex items-center gap-2">
                <label htmlFor="go" className="text-[0.875rem] text-ink-2 max-md:sr-only">{t.doc.go}</label>
                <input id="go" placeholder="39" value={number} onChange={(event) => setNumber(event.target.value)} inputMode="text" autoComplete="off" className="field !min-h-9 !w-20 !py-1 text-center md:!w-24" />
                <button type="submit" className="btn btn-quiet !min-h-9 !px-3 text-[0.875rem]">{t.doc.goButton}</button>
              </form>
            )}
            {!upload && (
              <p className="ms-auto hidden text-[0.8125rem] text-ink-3 xl:block">
                <Range articles={articles} total={law.articleCount} />
              </p>
            )}
          </div>
          {missing && <p className="mb-4 text-danger" role="alert">{t.doc.notFound}</p>}
          {law.notes && <p className="mb-5 max-w-[76ch] text-[0.875rem] text-ink-2">{law.notes[locale]}</p>}

          <div className="rounded-xl bg-page px-5 py-2 sm:px-8">
            {articles.map((article, index) => (
              <Row key={article.key} article={article} previous={articles[index - 1]} view={view} active={article.key === at} />
            ))}
          </div>

          <nav className="no-print mt-6 flex justify-between gap-4">
            {from > 0 ? (
              <Link href={`/library/${law.slug}?from=${Math.max(0, from - size)}`} className="btn btn-quiet">
                <Icon name="back" size={18} className="rtl:-scale-x-100" />
                {t.doc.previous}
              </Link>
            ) : (
              <span />
            )}
            {last < law.articleCount && (
              <Link href={`/library/${law.slug}?from=${last}`} className="btn btn-quiet">
                {t.doc.next}
                <Icon name="arrow" size={18} className="rtl:-scale-x-100" />
              </Link>
            )}
          </nav>
        </div>
      </div>
    </main>
  );
}

function Range({ articles, total }: { articles: Article[]; total: number }) {
  const { t, locale } = usePreferences();
  const plain = (article: Article | undefined) => article?.key.split("-")[0] ?? "";
  return <>{t.doc.range(plain(articles[0]), plain(articles.at(-1)), formatNumber(total, locale))}</>;
}

/**
 * One article. Side by side, French is always on the left and Arabic on the
 * right with the number between them, as on facing pages.
 */
function Row({ article, previous, view, active }: { article: Article; previous?: Article; view: View; active: boolean }) {
  const { t } = usePreferences();
  const note = useAmendmentNote();
  const headingOf = (lang: Lang) => article.sides[lang]?.heading.at(-1);
  const changed = (["fr", "ar"] as const).some((lang) => headingOf(lang) && headingOf(lang) !== previous?.sides[lang]?.heading.at(-1));
  const both = view === "both";
  const languages: Lang[] = both ? ["fr", "ar"] : [view];
  const number = article.key.replace(/^p/, "");

  const cell = (lang: Lang) => {
    const side = article.sides[lang];
    const amendment = side && note(side);
    return (
      <div key={lang} className="min-w-0">
        {side?.status === "repealed" ? (
          <p className="text-ink-3" dir={dirOf(lang)}>{t.reader.repealed}</p>
        ) : side ? (
          <LawText text={side.text} lang={lang} />
        ) : (
          <p className="text-[0.875rem] text-ink-3">{t.reader.missing(lang)}</p>
        )}
        {side?.staleSince && <p className={`mt-2 text-[0.8125rem] text-danger ${both && lang === "ar" ? "text-right" : "text-start"}`}>{t.thread.stale(side.staleSince)}</p>}
        {amendment && side?.amendedBy && <p className={`mt-2 text-[0.8125rem] text-ink-3 ${both && lang === "ar" ? "text-right" : "text-start"}`}>{amendment}</p>}
      </div>
    );
  };

  return (
    <article id={`a-${article.key}`} dir={both ? "ltr" : dirOf(view)} className="scroll-mt-36">
      {changed && (
        <div className={`pb-3 pt-9 font-semibold leading-snug ${both ? "grid grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)] gap-x-5" : ""}`}>
          {both ? (
            <>
              <h2 lang="fr">{headingOf("fr")}</h2>
              <span />
              <p lang="ar" dir="rtl">{headingOf("ar")}</p>
            </>
          ) : (
            <h2 lang={view}>{headingOf(view)}</h2>
          )}
        </div>
      )}
      <div className={both ? "grid grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)] gap-x-5 py-4" : "grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 py-4 max-sm:grid-cols-1 max-sm:gap-y-1"}>
        {both && cell(languages[0])}
        <div className={both ? "text-center" : ""}>
          {active ? (
            <span className={`tab ${both ? "!min-w-0 !rounded-md" : "-ms-3"}`}><bdi>{label(article, view, number)}</bdi></span>
          ) : (
            <span className="cloth-text inline-block pt-0.5 font-semibold tabular-nums"><bdi>{label(article, view, number)}</bdi></span>
          )}
        </div>
        {cell(both ? "ar" : languages[0])}
      </div>
    </article>
  );
}

function label(article: Article, view: View, number: string): string {
  if (article.key.startsWith("p")) return Object.values(article.sides)[0]?.label ?? number;
  const side = view === "both" ? (article.sides.fr ?? article.sides.ar) : article.sides[view];
  return (side?.label ?? number).replace(/^(?:Art\.|المادة)\s*/, "");
}

/** Used when the server cannot see the visitor's id: loads the file from the browser. */
export function DocLoader({ slug, size }: { slug: string; size: number }) {
  const { t } = usePreferences();
  const [page, setPage] = useState<DocPage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    Promise.all([
      api<{ document: DocumentSummary }>(`/api/documents/${slug}`),
      api<{ articles: Article[] }>(`/api/documents/${slug}/articles?from=0&limit=${size}`),
    ])
      .then(([{ document: law }, { articles }]) => setPage({ document: law, articles, outline: [], from: 0, size, at: null, missing: false }))
      .catch(() => setFailed(true));
  }, [slug, size]);
  if (page) return <DocReader {...page} />;
  return (
    <main id="main" className="mx-auto max-w-xl px-5 py-24">
      {failed ? (
        <>
          <h1 className="text-3xl font-semibold tracking-[-0.02em]">{t.errors.notFound}</h1>
          <Link href="/library" className="btn btn-main mt-7">{t.library.title}</Link>
        </>
      ) : (
        <p className="text-ink-2">{t.reader.loading}…</p>
      )}
    </main>
  );
}
