"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { TOPIC_GROUPS, TOPICS, type Topic, type TopicGroup } from "@/lib/search/topics";
import { normalizeArabic, normalizeLatin } from "@/lib/search/text";
import type { DocumentSummary } from "@/lib/types";

const fold = (text: string) => normalizeArabic(normalizeLatin(text));
const HAYSTACK = new Map(
  TOPICS.map((topic) => [topic.id, fold([...Object.values(topic.name), ...topic.fr, ...topic.ar, ...topic.en, ...(topic.dz ?? [])].join(" | "))]),
);

/** Two columns of about the same length. */
const COLUMNS: TopicGroup[][] = [
  ["family", "inheritance", "housing", "contracts", "nationality"],
  ["work", "shopping", "rights"],
];

const SUFFIX = ["", "bis", "ter", "quater"];
/** "469-1" in the Civil Code is printed "469 bis"; "73-1" in the labour law stays "73-1". */
function printed(slug: string, key: string): string {
  const [base, order] = key.split("-");
  if (!order || (slug === "travail" && base === "73")) return key;
  if (slug === "nationalite" && base === "22") return `${base} ${SUFFIX[Number(order)]}`;
  return order === "1" ? `${base} bis` : `${base} bis ${Number(order) - 1}`;
}

export function TopicIndex({ documents }: { documents: DocumentSummary[] }) {
  const { t, locale } = usePreferences();
  const [filter, setFilter] = useState("");
  const laws = useMemo(() => new Map(documents.map((document) => [document.slug, document])), [documents]);
  const needle = fold(filter.trim());
  const groups = TOPIC_GROUPS.map((group) => ({
    ...group,
    topics: TOPICS.filter((topic) => topic.group === group.id && (!needle || HAYSTACK.get(topic.id)?.includes(needle))),
  })).filter((group) => group.topics.length);

  return (
    <main id="main" className="mx-auto max-w-[1400px] px-5 pb-24 pt-8 lg:px-10">
      <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-2">
        <div>
          <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.03em] rtl:tracking-normal">{t.topics.title}</h1>
          <p className="mt-2 max-w-[60ch] text-ink-2">{t.topics.intro}</p>
        </div>
        <label className="block">
          <span className="mb-1.5 block font-medium">{t.topics.filter}</span>
          <span className="relative block">
            <Icon name="search" className="pointer-events-none absolute inset-y-0 start-3.5 my-auto text-ink-3" />
            <input type="search" dir="auto" value={filter} onChange={(event) => setFilter(event.target.value)} className="field !min-h-12 !ps-11 text-base" />
          </span>
        </label>
      </div>

      <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[0.875rem]">
        {documents.map((law) => (
          <li key={law.id} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-4 w-2 rounded-t-[2px]" style={{ background: law.color }} />
            {law.title[locale]}
          </li>
        ))}
      </ul>

      {!groups.length && (
        <p className="mt-12 text-ink-2">
          {t.topics.none}{" "}
          <Link href={`/?q=${encodeURIComponent(filter.trim())}`} className="link">{t.nav.ask}</Link>
        </p>
      )}

      <div className="mt-10 grid items-start gap-x-16 lg:grid-cols-2">
        {COLUMNS.map((column, i) => (
          <div key={i}>
            {groups
              .filter((group) => column.includes(group.id))
              .map((group) => (
                <section key={group.id} aria-labelledby={`group-${group.id}`} className="mb-12">
                  <h2 id={`group-${group.id}`} className="mb-2 text-2xl font-semibold tracking-[-0.02em] rtl:tracking-normal">{group.name[locale]}</h2>
                  <ul className="divide-y divide-line-soft">
                    {group.topics.map((topic) => (
                      <TopicRow key={topic.id} topic={topic} laws={laws} />
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        ))}
      </div>
    </main>
  );
}

function TopicRow({ topic, laws }: { topic: Topic; laws: Map<string, DocumentSummary> }) {
  const { locale } = usePreferences();
  return (
    <li className="flex break-inside-avoid flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5">
      <Link href={`/?q=${encodeURIComponent(topic.name[locale])}`} className="leading-snug underline decoration-transparent underline-offset-4 transition-colors hover:decoration-brand">
        {topic.name[locale]}
      </Link>
      <span className="flex flex-wrap gap-1.5" dir="ltr">
        {Object.entries(topic.articles).flatMap(([slug, keys]) => {
          const law = laws.get(slug);
          if (!law) return [];
          return keys.map((key) => (
            <Link
              key={`${slug}-${key}`}
              href={`/library/${slug}?at=${key}`}
              title={`${law.title[locale]}, ${printed(slug, key)}`}
              className="tab !min-w-9 !rounded-[4px] !px-2 !py-1 text-[0.8125rem]"
              style={{ "--c": law.color } as CSSProperties}
            >
              {printed(slug, key)}
            </Link>
          ));
        })}
      </span>
    </li>
  );
}
