import { ask } from "@/lib/answer";
import { allow, isUuid, problem, requireVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Public endpoint, compatible with the first version of the app:
 * { message } in, { reply, language, abstained, rag_used, gemini_used, citations } out.
 */
export async function POST(request: Request) {
  const visitorId = await requireVisitor();
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const question = typeof body?.message === "string" ? body.message.trim() : "";
  if (!question) return problem('Send a JSON body with a "message".', 422);
  if (question.length > 4000) return problem("Keep the message under 4,000 characters.", 422);
  if (!allow(`ask:${visitorId}`, 40, 5 * 60_000)) return problem("Too many requests. Try again in a few minutes.", 429);

  try {
    const answer = await ask({
      question,
      visitorId,
      locale: "en",
      conversationId: isUuid(body?.conversation_id) ? body.conversation_id : null,
      documentIds: Array.isArray(body?.document_ids) ? body.document_ids.filter(isUuid) : [],
    });
    return Response.json({
      reply: answer.content,
      language: answer.language,
      abstained: answer.abstained,
      rag_used: answer.citations.length > 0,
      gemini_used: answer.engine === "gemini",
      citations: answer.citations,
      caveat: answer.caveat,
      conversation_id: answer.conversationId,
      message_id: answer.id,
    });
  } catch (error) {
    console.error("Could not answer", error);
    return problem("The search did not finish. Try again.", 500);
  }
}
