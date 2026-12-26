import { ask } from "@/lib/answer";
import type { AskEvent, Locale } from "@/lib/types";
import { allow, isUuid, problem, requireVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Body {
  message?: unknown;
  conversationId?: unknown;
  documentIds?: unknown;
  locale?: unknown;
}

/** Answers a question. Sends one JSON event per line as the answer takes shape. */
export async function POST(request: Request) {
  const visitorId = await requireVisitor();
  const body = (await request.json().catch(() => null)) as Body | null;
  const question = typeof body?.message === "string" ? body.message.trim() : "";
  if (!question) return problem("Write a question first.");
  if (question.length > 4000) return problem("Keep the question under 4,000 characters.");
  if (!allow(`ask:${visitorId}`, 40, 5 * 60_000)) {
    return problem("Too many questions in a short time. Wait a few minutes and try again.", 429);
  }

  const locale: Locale = body?.locale === "fr" || body?.locale === "ar" ? body.locale : "en";
  const documentIds = Array.isArray(body?.documentIds) ? body.documentIds.filter(isUuid).slice(0, 20) : [];
  const conversationId = isUuid(body?.conversationId) ? body.conversationId : null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AskEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // The reader has gone. The answer is still saved to the conversation.
        }
      };
      try {
        await ask({ question, visitorId, locale, conversationId, documentIds }, send);
      } catch (error) {
        console.error("Could not answer", error);
        send({ type: "error", message: "The search did not finish. Try again." });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by the client.
        }
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
