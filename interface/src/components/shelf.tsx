"use client";

import type { CSSProperties } from "react";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { formatNumber } from "@/lib/i18n";
import type { DocumentSummary, Locale } from "@/lib/types";

/*
  The shelf encodes two facts lawyers care about:
  height = rank in the hierarchy of norms, thickness = number of articles.
*/
const HEIGHT: Record<number, number> = { 1: 292, 2: 262, 3: 224, 4: 186 };

const widthOf = (articles: number) => Math.round(Math.min(188, Math.max(60, 50 + 3.9 * Math.sqrt(articles))));

/**
 * Largest type size at which a title fits on its spine, in at most three short
 * lines across or two lines along. Sizes are in em of a 16px book.
 */
function fitTitle(title: string, width: number, height: number, arabic: boolean): { across: boolean; size: number } {
  const words = title.split(/\s+/);
  const letter = arabic ? 0.4 : 0.51;
  const lead = arabic ? 1.28 : 1.14;
  const linesAt = (size: number, room: number) => {
    let lines = 1;
    let used = 0;
    for (const word of words) {
      const length = word.length * letter * size * 16;
      if (length > room) return Infinity;
      if (used && used + length + 0.25 * size * 16 > room) {
        lines++;
        used = length;
      } else used += length + (used ? 0.25 * size * 16 : 0);
    }
    return lines;
  };
  const room = height - 98;
  for (let size = width > 150 ? 1.95 : 1.35; size >= 1.2; size -= 0.05) {
    const lines = linesAt(size, width - 14);
    if (lines <= 3 && lines * size * 16 * lead <= room * 0.75) return { across: true, size };
  }
  for (let size = 1.55; size > 0.85; size -= 0.05) {
    const lines = linesAt(size, room);
    if (lines <= 2 && lines * size * 16 * lead <= width - 12) return { across: false, size };
  }
  return { across: false, size: 0.9 };
}

type Vars = CSSProperties & Record<`--${string}`, string | number>;

interface ShelfProps {
  documents: DocumentSummary[];
  selected: string | null;
  onSelect: (document: DocumentSummary) => void;
  onAdd: () => void;
  arrive?: boolean;
}

function Book({ document, index, pressed, onSelect, locale }: { document: DocumentSummary; index: number; pressed: boolean; onSelect: () => void; locale: Locale }) {
  const { t } = usePreferences();
  const folder = document.kind === "upload";
  const width = folder ? 78 : widthOf(document.articleCount);
  // A hyphen must not become a line break on a narrow spine.
  const title = document.title[locale].replace(/-/g, "\u2011");
  const lang = folder ? undefined : locale;
  const height = HEIGHT[document.rank] ?? 186;
  const { across, size } = folder ? { across: false, size: 0.875 } : fitTitle(title, width, height, locale === "ar");
  const wide = across && width > 150;
  const second = locale === "ar" ? "fr" : "ar";
  const style: Vars = { "--c": document.color, "--w": `calc(${width}px * var(--k, 1))`, "--h": `calc(${height}px * var(--k, 1))`, "--i": index };

  return (
    <button
      type="button"
      className={`book ${folder ? "folder" : ""}`}
      style={style}
      aria-pressed={pressed}
      aria-label={`${title}, ${folder ? t.passages(document.passageCount) : t.articles(document.articleCount)}`}
      title={title}
      onClick={onSelect}
    >
      {!folder && <span className="book-year">{document.asOf?.slice(0, 4)}</span>}
      <span className="book-title" lang={lang}>
        {across ? (
          <span style={{ fontSize: `${size}em` }}>
            {title}
            {wide && (
              <span lang={second} className={`mt-3 block opacity-85 ${second === "ar" ? "font-['Amiri'] text-[0.72em]" : "text-[0.6em]"}`}>
                {document.title[second]}
              </span>
            )}
          </span>
        ) : (
          <span className={`upright ${folder ? "line-clamp-2" : ""}`} style={{ fontSize: `${size}em` }} dir="auto">
            {title}
          </span>
        )}
      </span>
      <span className="book-count">{formatNumber(document.articleCount, locale)}</span>
    </button>
  );
}

export function Shelf({ documents, selected, onSelect, onAdd, arrive }: ShelfProps) {
  const { t, locale } = usePreferences();
  return (
    <div>
      <div className="overflow-x-auto overflow-y-hidden pt-7 [--k:.8] [scrollbar-width:thin] min-[1160px]:[--k:1]">
        <div className="shelf w-max min-w-full" data-arrive={arrive || undefined}>
          {documents.map((document, index) => (
            <Book key={document.id} document={document} index={index} locale={locale} pressed={selected === document.id} onSelect={() => onSelect(document)} />
          ))}
          <button
            type="button"
            className="book slot"
            style={{ "--w": "calc(112px * var(--k, 1))", "--h": "calc(186px * var(--k, 1))", "--i": documents.length } as Vars}
            onClick={onAdd}
          >
            <Icon name="plus" size={24} />
            <span>{t.home.add}</span>
          </button>
        </div>
      </div>
      <div className="board" />
    </div>
  );
}

/** A tiny shelf that shows which books were used for an answer. */
export function MiniShelf({ documents, cited, busy }: { documents: DocumentSummary[]; cited: Set<string>; busy?: boolean }) {
  return (
    <span className="mini" data-busy={busy || undefined} aria-hidden="true">
      {documents.map((document, index) => (
        <i
          key={document.id}
          data-on={cited.has(document.id) || undefined}
          style={
            {
              "--c": document.color,
              "--w": `${Math.round(Math.min(14, 3.5 + Math.sqrt(document.articleCount) * 0.33))}px`,
              "--h": `${{ 1: 24, 2: 21, 3: 17, 4: 13 }[document.rank] ?? 13}px`,
              "--i": index,
            } as Vars
          }
        />
      ))}
    </span>
  );
}
