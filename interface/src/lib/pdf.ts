import { getDocumentProxy } from "unpdf";

/*
  Text extraction for PDFs.

  French and English pages can be read in the order they are stored. Arabic pages
  often cannot: words come out reversed, glued together or one letter at a time.
  For those pages the text is rebuilt from where each piece sits on the page.
*/

interface Piece {
  text: string;
  left: number;
  right: number;
  y: number;
  size: number;
}

const ARABIC = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const count = (text: string, pattern: RegExp) => (text.match(pattern) ?? []).length;
const isArabic = (text: string) =>
  count(text, /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) > count(text, /[A-Za-zÀ-ÿ]/g);

const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "«": "»", "»": "«", "<": ">", ">": "<" };
const mirror = (text: string) => text.replace(/[()[\]{}«»<>]/g, (mark) => MIRROR[mark]);

/*
  Justified Arabic stretches the stroke between letters, which looks like a space.
  The shape of a letter tells whether it is joined to its neighbour. In Unicode,
  letters that join on both sides come in fours: isolated, final, initial, medial.
*/
const FOURS = [
  0xfe89, 0xfe8f, 0xfe95, 0xfe99, 0xfe9d, 0xfea1, 0xfea5, 0xfeb1, 0xfeb5, 0xfeb9, 0xfebd, 0xfec1,
  0xfec5, 0xfec9, 0xfecd, 0xfed1, 0xfed5, 0xfed9, 0xfedd, 0xfee1, 0xfee5, 0xfee9, 0xfef1,
];
const JOINS_NEXT = new Set(FOURS.flatMap((code) => [code + 2, code + 3]));
const JOINS_PREVIOUS = new Set([
  ...FOURS.flatMap((code) => [code + 1, code + 3]),
  0xfe82, 0xfe84, 0xfe86, 0xfe88, 0xfe8e, 0xfe94, 0xfeaa, 0xfeac, 0xfeae, 0xfeb0, 0xfeee, 0xfef0, 0xfef6, 0xfef8, 0xfefa, 0xfefc,
]);
const bare = (text: string) => text.replace(/[\u064B-\u0652\u0670\uFE70-\uFE7F\s]/g, "");

function areJoined(before: string, after: string): boolean {
  const last = bare(before).at(-1)?.charCodeAt(0) ?? 0;
  const first = bare(after).charCodeAt(0) || 0;
  return JOINS_NEXT.has(last) || JOINS_PREVIOUS.has(first);
}

const LATIN = /^[\dA-Za-z.,/%°-]+$/;
const HAS_VALUE = /[\dA-Za-z]/;

/** Joins the pieces of one right-to-left line in reading order. */
function readLine(pieces: Piece[]): string {
  const ordered = [...pieces].sort((a, b) => b.right - a.right);

  // Numbers and Latin words run left to right, so their pieces are gathered first.
  const runs: Piece[][] = [];
  for (const piece of ordered) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    const touching = previous && previous.left - piece.right < piece.size * 0.2;
    if (run && previous && touching && LATIN.test(previous.text) && LATIN.test(piece.text)) run.push(piece);
    else runs.push([piece]);
  }
  // A full stop after a number belongs to the sentence, not to the number.
  const settled = runs.flatMap((run) => {
    const last = run.at(-1);
    return run.length > 1 && last && !HAS_VALUE.test(last.text) ? [run.slice(0, -1), [last]] : [run];
  });

  let line = "";
  let edge: number | null = null;
  for (const run of settled) {
    const text = [...run].reverse().map((piece) => piece.text).join("");
    const gap = edge === null ? 0 : edge - Math.max(...run.map((piece) => piece.right));
    if (line && gap > run[0].size * 0.14 && !line.endsWith(" ") && !areJoined(line, text)) line += " ";
    line += ARABIC.test(text) ? text : mirror(text);
    edge = Math.min(...run.map((piece) => piece.left));
  }
  return line.replace(/\s+/g, " ").trim();
}

function linesOf(pieces: Piece[]): Piece[][] {
  const lines: Piece[][] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    const line = lines.at(-1);
    if (line && Math.abs(line[0].y - piece.y) < Math.max(2.5, piece.size * 0.35)) line.push(piece);
    else lines.push([piece]);
  }
  return lines;
}

/** The empty strip between two columns, if the page has one. */
function findGutter(pieces: Piece[], lines: number, width: number): number | null {
  let best: { x: number; crossing: number } | null = null;
  for (let x = width * 0.42; x <= width * 0.58; x += 2) {
    const crossing = pieces.filter((piece) => piece.left < x && piece.right > x).length;
    if (!best || crossing < best.crossing) best = { x, crossing };
  }
  if (!best || best.crossing > lines * 0.08) return null;
  const { x } = best;
  const beside = (test: (piece: Piece) => boolean) => new Set(pieces.filter(test).map((piece) => Math.round(piece.y))).size;
  const enough = Math.max(8, lines * 0.35);
  return beside((piece) => piece.left >= x) >= enough && beside((piece) => piece.right <= x) >= enough ? x : null;
}

/** Rebuilds an Arabic page. The Journal officiel is set in two columns, right one first. */
function readArabicPage(pieces: Piece[], width: number): string {
  const lines = linesOf(pieces);
  const gutter = findGutter(pieces, lines.length, width);
  if (gutter === null) return lines.map(readLine).join("\n");
  const side = (right: boolean) => linesOf(pieces.filter((piece) => (piece.left + piece.right) / 2 >= gutter === right));
  return [...side(true), ...side(false)].map(readLine).join("\n");
}

/**
 * Many Arabic fonts store the joined letters "لم", "لج", "لح" and "لخ" backwards,
 * which turns "المادة" into "املادة". A bare alif before these letters is not how
 * any common word starts, so the pattern is safe to undo when it keeps appearing.
 */
function repairLigatures(text: string): string {
  const broken = /(^|[\s"«(])([وبفك]?)ا([مجحخ])ل/g;
  return count(text, broken) >= 3 ? text.replace(broken, "$1$2ال$3") : text;
}

const tidy = (text: string) =>
  text
    .normalize("NFKC")
    // Letter stretchers that some fonts map to Cyrillic characters.
    .replace(/[\u0460-\u0489\u0640]/g, "")
    .replace(/ ([،؛:.!؟])/g, "$1");

/** The text of each page, in reading order. */
export async function readPdf(bytes: Uint8Array): Promise<string[]> {
  const pdf = await getDocumentProxy(bytes);
  const pages: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const { items } = await page.getTextContent();
    const pieces: Piece[] = [];
    let plain = "";
    for (const item of items) {
      if (!("str" in item)) continue;
      plain += item.str + (item.hasEOL ? "\n" : "");
      if (!item.str.trim()) continue;
      const [, , , , x, y] = item.transform as number[];
      pieces.push({ text: item.str, left: x, right: x + item.width, y, size: item.height || Math.abs(Number(item.transform[3])) || 10 });
    }
    pages.push(isArabic(plain) ? readArabicPage(pieces, page.getViewport({ scale: 1 }).width) : plain);
    page.cleanup();
  }
  const whole = pages.join("");
  if (!isArabic(whole)) return pages;
  const repaired = repairLigatures(pages.map(tidy).join("\f"));
  return repaired.split("\f");
}

/** True when a font gives meaningless letters, so that nothing useful can be searched. */
export function isScrambled(text: string): boolean {
  const letters = count(text, /\p{L}/gu);
  const strange = count(text, /[\u0180-\u024F\u0370-\u03FF\u0400-\u052F\uE000-\uF8FF\uFFFD]/g);
  return letters > 60 && strange / letters > 0.03;
}
