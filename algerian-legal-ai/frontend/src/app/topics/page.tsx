import type { Metadata } from "next";
import { TopicIndex } from "@/components/topic-index";
import { dictionaries } from "@/lib/i18n";
import { listDocuments } from "@/lib/library";
import { readLocale } from "@/lib/preferences";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: dictionaries[await readLocale()].topics.title };
}

export default async function TopicsPage() {
  return <TopicIndex documents={await listDocuments(null)} />;
}
