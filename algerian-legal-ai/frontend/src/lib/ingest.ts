import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { documents, passages } from "@/db/schema";
import { ensureCorpus } from "@/lib/corpus";
import { isScrambled, readPdf } from "@/lib/pdf";
import { detectDocumentLanguage, indexTerms } from "@/lib/search/text";

export const MAX_BYTES = 15 * 1024 * 1024;
const MAX_CHARS = 1_600_000;
const UPLOAD_COLOR = "#75602f";
const TYPES = ["pdf", "docx", "txt", "md"] as const;

/** A problem the person can fix. The message is shown to them as is. */
export class UploadError extends Error {}

const extensionOf = (name: string) => name.toLowerCase().split(".").pop() ?? "";

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older Arabic and French files are often in a Windows encoding.
    const arabic = new TextDecoder("windows-1256").decode(bytes);
    const letters = (arabic.match(/[\u0621-\u064A]/g) ?? []).length;
    return letters > arabic.length * 0.25 ? arabic : new TextDecoder("windows-1252").decode(bytes);
  }
}

const stripMarkdown = (text: string) =>
  text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/^>\s?/gm, "");

/** Text of each page. Formats without pages return a single one. */
async function extractPages(name: string, bytes: Uint8Array): Promise<string[]> {
  switch (extensionOf(name)) {
    case "pdf": {
      try {
        return await readPdf(new Uint8Array(bytes));
      } catch (error) {
        throw new UploadError(
          /password/i.test(String(error))
            ? "This PDF is protected by a password. Remove the password and try again."
            : "This PDF could not be read. It may be damaged.",
        );
      }
    }
    case "docx": {
      const mammoth = await import("mammoth");
      try {
        const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
        return [value.replace(/\n{2,}/g, "\n")];
      } catch {
        throw new UploadError("This Word file could not be read. Save it as .docx and try again.");
      }
    }
    case "md":
      return [stripMarkdown(decodeText(bytes))];
    default:
      return [decodeText(bytes)];
  }
}

const cleanPage = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/\u0000/g, "")
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();

/** Reads a file and stores its text. Indexing is a separate step. */
export async function storeUpload(ownerId: string, file: File) {
  await ensureCorpus();
  const extension = extensionOf(file.name);
  if (!TYPES.some((type) => type === extension)) {
    throw new UploadError("Use a PDF, Word (.docx), text or Markdown file.");
  }
  if (file.size > MAX_BYTES) throw new UploadError("This file is larger than 15 MB.");
  if (file.size === 0) throw new UploadError("This file is empty.");

  const pages = (await extractPages(file.name, new Uint8Array(await file.arrayBuffer()))).map(cleanPage);
  const length = pages.reduce((sum, page) => sum + page.length, 0);
  if (length < 40) {
    throw new UploadError(
      extension === "pdf"
        ? "This PDF has no selectable text. If it is a scan, run text recognition (OCR) on it first."
        : "This file contains almost no text.",
    );
  }
  if (isScrambled(pages.join("\n").slice(0, 60_000))) {
    throw new UploadError("The letters in this file cannot be read because of its fonts. Export it again from the original, or run text recognition (OCR) on it.");
  }
  if (length > MAX_CHARS) throw new UploadError("This document is too long. Split it into smaller files.");

  const title = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || file.name;
  const localized = { en: title, fr: title, ar: title };
  const [created] = await db
    .insert(documents)
    .values({
      slug: `doc-${randomUUID()}`,
      ownerId,
      kind: "upload",
      rank: 4,
      color: UPLOAD_COLOR,
      title: localized,
      cite: localized,
      filename: file.name,
      mimeType: file.type || null,
      sizeBytes: file.size,
      pageCount: extension === "pdf" ? pages.length : null,
      status: "uploaded",
      pendingPages: pages,
      sortOrder: 1000,
    })
    .returning();
  return created;
}

/* ---------------------------------------------------------------- Splitting */

interface Block {
  label: string;
  number: string | null;
  page: number;
  text: string;
}

const HEADINGS = [
  /^(?:article|art\.?)\s*(?:n[°o]\s*)?(\d{1,4}|premier|1er|[ivxlc]{1,6})\b/i,
  /^(?:المادة|مادة|البند|بند)\s*:?\s*(\d{1,4}|[\u0621-\u064A]+)/,
  /^(?:clause|section)\s+(\d{1,3}(?:\.\d{1,3})*)\b/i,
];
const NUMBERED = /^(\d{1,2}(?:\.\d{1,2}){0,2})\s*[.)–-]\s+(?=\p{Lu}|[\u0621-\u064A])/u;
const TARGET = 900;

function headingOf(line: string, numbered: boolean): { label: string; number: string } | null {
  for (const pattern of HEADINGS) {
    const match = line.match(pattern);
    if (match) return { label: match[0].trim(), number: match[1] };
  }
  const match = numbered ? line.match(NUMBERED) : null;
  return match ? { label: `§ ${match[1]}`, number: match[1] } : null;
}

/** Rejoins lines that were only broken by the page width. */
function reflow(lines: string[]): string {
  const out: string[] = [];
  for (const line of lines) {
    const previous = out.at(-1);
    const continues = previous && !/[.:;!?؟؛»)]$/.test(previous) && !/^(?:[-–—•*]|\d{1,2}\s*[.)°-]|[a-z]\))/.test(line);
    if (previous && continues && previous.length > 40) {
      out[out.length - 1] = previous.endsWith("-") && /^\p{Ll}/u.test(line) ? previous.slice(0, -1) + line : `${previous} ${line}`;
    } else out.push(line);
  }
  return out.join("\n");
}

function splitLong(block: Block): Block[] {
  if (block.text.length <= 2600) return [block];
  const parts: Block[] = [];
  let current = "";
  for (const piece of block.text.split(/(?<=[.!?؟;؛])\s+|\n/)) {
    if (current && current.length + piece.length > TARGET * 1.6) {
      parts.push({ ...block, text: current });
      current = "";
    }
    current = current ? `${current}\n${piece}` : piece;
  }
  if (current) parts.push({ ...block, text: current });
  return parts.map((part, i) => (i ? { ...part, label: `${block.label} (${i + 1})` } : part));
}

export function splitDocument(pages: string[]): Block[] {
  const lines = pages.flatMap((page, index) =>
    page.split("\n").map((text) => ({ text: text.trim(), page: index + 1 })),
  ).filter((line) => line.text && !/^[-–—\s]*\d{1,4}[-–—\s]*$/.test(line.text));

  const articles = lines.filter((line) => headingOf(line.text, false)).length;
  const numbered = lines.filter((line) => NUMBERED.test(line.text)).length;
  const useNumbers = articles < 2 && numbered >= 3;
  const structured = articles >= 2 || useNumbers;

  const blocks: Block[] = [];
  let buffer: string[] = [];
  let label = "";
  let number: string | null = null;
  let page = 1;
  const flush = () => {
    const text = reflow(buffer).trim();
    if (text.length > 15) {
      blocks.push({ label: label || (pages.length > 1 ? `p. ${page}` : `§ ${blocks.length + 1}`), number, page, text });
    }
    buffer = [];
  };

  for (const line of lines) {
    const heading = structured ? headingOf(line.text, useNumbers) : null;
    const size = buffer.reduce((sum, text) => sum + text.length, 0);
    if (heading) {
      flush();
      ({ label, number } = heading);
      page = line.page;
    } else if ((!structured || !label) && size > TARGET && /[.!?؟:]$/.test(buffer.at(-1) ?? "")) {
      flush();
      page = line.page;
    } else if (!buffer.length) page = line.page;
    buffer.push(line.text);
  }
  flush();
  return blocks.flatMap(splitLong);
}

/** Splits and indexes a stored upload so that it can be searched. */
export async function indexUpload(ownerId: string, filename: string, isSynthetic = false) {
  await ensureCorpus();
  const [row] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.ownerId, ownerId), eq(documents.filename, filename)))
    .orderBy(desc(documents.createdAt))
    .limit(1);
  if (!row) throw new UploadError("This file was not found. Upload it again.");
  if (!row.pendingPages) {
    if (row.status === "ready") return row;
    throw new UploadError("This file was not found. Upload it again.");
  }

  try {
    const blocks = splitDocument(row.pendingPages);
    if (!blocks.length) throw new UploadError("No readable text was found in this file.");
    const lang = detectDocumentLanguage(row.pendingPages.join("\n"));
    const values = blocks.map((block, ordinal) => {
      const own = detectDocumentLanguage(block.text);
      const blockLang = own === "ar" || lang === "ar" ? own : lang;
      const terms = indexTerms(block.text, blockLang);
      return {
        documentId: row.id,
        lang: blockLang,
        ordinal,
        articleKey: `p${ordinal + 1}`,
        articleNumber: block.number,
        label: block.label,
        heading: [],
        content: block.text,
        page: row.pageCount ? block.page : null,
        terms: terms.join(" "),
        headTerms: indexTerms(row.title.en, lang).join(" "),
        tokenCount: terms.length,
      };
    });
    return await db.transaction(async (tx) => {
      await tx.delete(passages).where(eq(passages.documentId, row.id));
      for (let i = 0; i < values.length; i += 400) await tx.insert(passages).values(values.slice(i, i + 400));
      const [updated] = await tx
        .update(documents)
        .set({
          status: "ready",
          error: null,
          pendingPages: null,
          isSynthetic,
          languages: [...new Set(values.map((value) => value.lang))],
          articleCount: values.length,
          passageCount: values.length,
          updatedAt: new Date(),
        })
        .where(eq(documents.id, row.id))
        .returning();
      return updated;
    });
  } catch (error) {
    const message = error instanceof UploadError ? error.message : "This file could not be indexed.";
    await db.update(documents).set({ status: "failed", error: message, pendingPages: null }).where(eq(documents.id, row.id));
    throw error instanceof UploadError ? error : new UploadError(message);
  }
}
