import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocLoader, DocReader } from "@/components/doc-reader";
import { articlesBetween, findDocument, ordinalOf, outlineOf } from "@/lib/library";
import { readLocale } from "@/lib/preferences";
import { readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 40;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ at?: string; from?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const document = await findDocument((await params).slug, await readVisitor());
  return document ? { title: document.title[await readLocale()] } : {};
}

export default async function DocumentPage({ params, searchParams }: Props) {
  const [{ slug }, { at, from }] = await Promise.all([params, searchParams]);
  const document = await findDocument(slug, await readVisitor());
  if (!document) {
    if (slug.startsWith("doc-")) return <DocLoader slug={slug} size={PAGE_SIZE} />;
    notFound();
  }

  const position = at ? await ordinalOf(document.id, at) : null;
  const start = position ?? (Math.max(0, Math.floor(Number(from ?? 0))) || 0);
  const first = Math.min(Math.floor(start / PAGE_SIZE) * PAGE_SIZE, Math.max(0, document.articleCount - 1));
  const [articles, outline] = await Promise.all([
    articlesBetween(document.id, first, first + PAGE_SIZE - 1),
    outlineOf(document.id),
  ]);
  return (
    <DocReader
      key={`${slug}-${first}`}
      document={document}
      articles={articles}
      outline={outline}
      from={first}
      size={PAGE_SIZE}
      at={position === null ? null : (at ?? null)}
      missing={Boolean(at) && position === null}
    />
  );
}
