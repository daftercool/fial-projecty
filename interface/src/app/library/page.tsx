import type { Metadata } from "next";
import { LibraryView } from "@/components/library-view";
import { dictionaries } from "@/lib/i18n";
import { listDocuments } from "@/lib/library";
import { readLocale } from "@/lib/preferences";
import { readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dictionaries[await readLocale()].library.title };
}

export default async function LibraryPage() {
  return <LibraryView documents={await listDocuments(await readVisitor())} />;
}
