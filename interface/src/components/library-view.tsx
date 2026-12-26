"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { QuoteCard } from "@/components/quote-card";
import { Shelf } from "@/components/shelf";
import { UploadPanel } from "@/components/upload-panel";
import { api } from "@/lib/client";
import { formatDate, formatNumber } from "@/lib/i18n";
import type { Citation, DocumentSummary } from "@/lib/types";

export function LibraryView({ documents: initial }: { documents: DocumentSummary[] }) {
  const { t, locale } = usePreferences();
  const router = useRouter();
  const [documents, setDocuments] = useState(initial);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ for: string; list: Citation[] } | null>(null);
  const addSection = useRef<HTMLElement>(null);

  useEffect(() => {
    api<{ documents: DocumentSummary[] }>("/api/documents")
      .then((data) => setDocuments(data.documents))
      .catch(() => undefined);
  }, []);

  // Search while typing, a moment after the last key.
  const term = query.trim();
  useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    const timer = setTimeout(() => {
      api<{ results: Citation[] }>(`/api/search?q=${encodeURIComponent(term)}&lang=${locale}&limit=12`)
        .then((data) => live && setResults({ for: term, list: data.results }))
        .catch(() => live && setResults({ for: term, list: [] }));
    }, 220);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term, locale]);

  const laws = documents.filter((document) => document.kind !== "upload");
  const uploads = documents.filter((document) => document.kind === "upload");
  const ready = documents.filter((document) => document.status === "ready");
  const passages = ready.reduce((sum, document) => sum + document.passageCount, 0);
  const searching = term.length >= 2;

  return (
    <main id="main" className="pb-24">
      <div className="mx-auto max-w-[1400px] px-5 pt-8 lg:px-10">
        <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.03em] rtl:tracking-normal">{t.library.title}</h1>
            <p className="mt-2 max-w-[56ch] text-ink-2">{t.library.intro}</p>
          </div>
          <label className="block">
            <span className="mb-1.5 block font-medium">{t.library.search}</span>
            <span className="relative block">
              <Icon name="search" className="pointer-events-none absolute inset-y-0 start-3.5 my-auto text-ink-3" />
              <input type="search" dir="auto" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.library.searchHint} className="field !min-h-12 !ps-11 text-base" />
            </span>
          </label>
        </div>
      </div>

      {searching ? (
        <section className="mx-auto max-w-[860px] px-5 pt-10 lg:px-10" aria-live="polite">
          {results && (
            <p className="mb-5 text-ink-2">{results.list.length ? t.library.results(results.list.length) : t.library.noResults}</p>
          )}
          <div className="space-y-4 ps-3">
            {results?.list.map((citation) => (
              <QuoteCard
                key={citation.passage_id}
                citation={citation}
                asked={locale}
                open={false}
                onOpen={() => router.push(`/library/${citation.document_slug}?at=${citation.article_key}`)}
              />
            ))}
          </div>
        </section>
      ) : (
        <>
          <div className="pt-4">
            <Shelf
              documents={ready}
              selected={null}
              onSelect={(document) => router.push(`/library/${document.slug}`)}
              onAdd={() => addSection.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
            />
          </div>

          <div className="mx-auto max-w-[1400px] px-5 lg:px-10">
            <section aria-labelledby="laws" className="pt-10">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 id="laws" className="text-2xl font-semibold tracking-[-0.02em]">{t.library.laws}</h2>
                <p className="text-[0.875rem] text-ink-3">{t.library.status(formatNumber(passages, locale), ready.length)}</p>
              </div>
              <ul className="mt-3 divide-y divide-line">
                {laws.map((law) => (
                  <LawRow key={law.id} law={law} />
                ))}
              </ul>
            </section>

            <section id="add" ref={addSection} aria-labelledby="yours" className="scroll-mt-24 pt-16">
              <h2 id="yours" className="mb-5 text-2xl font-semibold tracking-[-0.02em]">{t.library.yours}</h2>
              <UploadPanel
                uploads={uploads}
                onAdded={(document) => setDocuments((list) => [...list.filter((item) => item.id !== document.id), document])}
                onRemoved={(id) => setDocuments((list) => list.filter((item) => item.id !== id))}
              />
            </section>
          </div>
        </>
      )}
    </main>
  );
}

function LawRow({ law }: { law: DocumentSummary }) {
  const { t, locale } = usePreferences();
  const second = locale === "ar" ? "fr" : "ar";
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 py-5 lg:grid-cols-[auto_minmax(0,1.5fr)_minmax(0,1fr)]">
      <span aria-hidden="true" className="h-14 w-3 rounded-t-[2px]" style={{ background: law.color }} />
      <div>
        <Link href={`/library/${law.slug}`} className="group inline-flex flex-wrap items-baseline gap-x-4">
          <span lang={locale} className="font-law text-[1.5rem] font-semibold leading-tight underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-brand">
            {law.title[locale]}
          </span>
          <span lang={second} className={`font-law leading-tight text-ink-3 ${second === "ar" ? "text-[1.35rem]" : "text-[1.15rem]"}`}>
            {law.title[second]}
          </span>
        </Link>
        {law.reference && <p className="mt-1 text-[0.875rem] text-ink-2">{law.reference[locale]}</p>}
        {law.notes && <p className="mt-1 max-w-[70ch] text-[0.875rem] text-ink-3">{law.notes[locale]}</p>}
      </div>
      <div className="col-start-2 flex flex-wrap content-start items-baseline gap-x-5 gap-y-1 text-[0.875rem] text-ink-2 lg:col-start-3 lg:justify-end">
        <span className="tabular-nums">{t.articles(law.articleCount)}</span>
        {law.asOf && <span>{t.asOf(formatDate(law.asOf, locale))}</span>}
        <span className="flex gap-4 lg:w-full lg:justify-end">
          {(["fr", "ar"] as const).map((lang) =>
            law.sources?.[lang] ? (
              <a key={lang} href={law.sources[lang].url} target="_blank" rel="noreferrer" title={law.sources[lang].name} className="link">
                {t.library.official} ({t.languages[lang]})
              </a>
            ) : null,
          )}
        </span>
      </div>
    </li>
  );
}
