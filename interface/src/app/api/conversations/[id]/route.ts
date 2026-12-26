import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { loadConversation } from "@/lib/answer";
import { ensureCorpus } from "@/lib/corpus";
import { isUuid, problem, readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const visitorId = await readVisitor();
  const conversation = isUuid(id) && visitorId ? await loadConversation(id, visitorId) : null;
  return conversation ? Response.json({ conversation }) : problem("This conversation was not found.", 404);
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  const visitorId = await readVisitor();
  if (!isUuid(id) || !visitorId) return problem("This conversation was not found.", 404);
  await ensureCorpus();
  const removed = await db
    .delete(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.visitorId, visitorId)))
    .returning({ id: conversations.id });
  return removed.length ? Response.json({ deleted: id }) : problem("This conversation was not found.", 404);
}
