import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { ensureCorpus } from "@/lib/corpus";
import type { ConversationSummary } from "@/lib/types";
import { readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET() {
  const visitorId = await readVisitor();
  if (!visitorId) return Response.json({ conversations: [] });
  await ensureCorpus();
  const rows = await db
    .select({ id: conversations.id, title: conversations.title, updatedAt: conversations.updatedAt })
    .from(conversations)
    .where(eq(conversations.visitorId, visitorId))
    .orderBy(desc(conversations.updatedAt))
    .limit(100);
  const list: ConversationSummary[] = rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
  return Response.json({ conversations: list });
}
