import type { Metadata } from "next";
import { AskWorkspace } from "@/components/ask-workspace";
import { loadConversation } from "@/lib/answer";
import { listDocuments } from "@/lib/library";
import { isUuid, readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  const visitorId = await readVisitor();
  return { visitorId, conversation: visitorId && isUuid(id) ? await loadConversation(id, visitorId) : null };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { conversation } = await load((await params).id);
  return conversation ? { title: conversation.title } : {};
}

export default async function ConversationPage({ params }: Props) {
  const { id } = await params;
  const { visitorId, conversation } = await load(id);
  return (
    <AskWorkspace key={id} documents={await listDocuments(visitorId)} conversationId={id} conversation={conversation} />
  );
}
