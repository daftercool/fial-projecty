import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { ensureCorpus } from "@/lib/corpus";
import { isUuid, problem, readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

/** Records whether an answer helped: 1 yes, -1 no, 0 clears it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorId = await readVisitor();
  const body = (await request.json().catch(() => null)) as { value?: unknown } | null;
  const value = body?.value === 1 || body?.value === -1 ? body.value : 0;
  if (!isUuid(id) || !visitorId) return problem("This answer was not found.", 404);
  await ensureCorpus();
  const updated = await db
    .update(messages)
    .set({ feedback: value })
    .where(
      and(
        eq(messages.id, id),
        inArray(
          messages.conversationId,
          db.select({ id: conversations.id }).from(conversations).where(eq(conversations.visitorId, visitorId)),
        ),
      ),
    )
    .returning({ id: messages.id });
  return updated.length ? Response.json({ value }) : problem("This answer was not found.", 404);
}
