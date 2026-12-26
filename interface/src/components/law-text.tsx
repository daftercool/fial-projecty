import { dirOf } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

const ITEM = /^(?:[-–—•]|\d{1,2}\s*(?:[-°).]|°\))|\(\d{1,2}\)|[a-h]\))/;

interface Piece {
  text: string;
  marked: boolean;
}

interface Line {
  item: boolean;
  pieces: Piece[];
}

function layout(text: string, highlights: [number, number][]): Line[] {
  const lines: Line[] = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const pieces: Piece[] = [];
    let cursor = 0;
    for (const [from, to] of highlights) {
      const start = Math.max(cursor, from - offset);
      const end = Math.min(line.length, to - offset);
      if (end <= start) continue;
      if (start > cursor) pieces.push({ text: line.slice(cursor, start), marked: false });
      pieces.push({ text: line.slice(start, end), marked: true });
      cursor = end;
    }
    if (cursor < line.length) pieces.push({ text: line.slice(cursor), marked: false });
    lines.push({ item: ITEM.test(line), pieces });
    offset += line.length + 1;
  }
  return lines;
}

/** The words of the law, with the sentences that support an answer marked. */
export function LawText({ text, lang, highlights = [], className = "", cutStart, cutEnd }: {
  text: string;
  lang: Lang;
  highlights?: [number, number][];
  className?: string;
  cutStart?: boolean;
  cutEnd?: boolean;
}) {
  const lines = layout(text, [...highlights].sort((a, b) => a[0] - b[0]));
  return (
    <div lang={lang} dir={dirOf(lang)} className={`law ${className}`}>
      {lines.map((line, i) => (
        <p key={i} className={line.item ? "item" : undefined}>
          {i === 0 && cutStart && "[…] "}
          {line.pieces.map((piece, j) => (piece.marked ? <mark key={j}>{piece.text}</mark> : piece.text))}
          {i === lines.length - 1 && cutEnd && " […]"}
        </p>
      ))}
    </div>
  );
}

/** Finds quoted sentences inside a longer text, to mark them there too. */
export function locate(text: string, quotes: string[]): [number, number][] {
  return quotes.flatMap((quote): [number, number][] => {
    const start = text.indexOf(quote);
    return quote && start >= 0 ? [[start, start + quote.length]] : [];
  });
}
