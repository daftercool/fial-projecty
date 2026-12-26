import { indexStats } from "@/lib/library";
import { geminiEnabled } from "@/lib/llm/gemini";
import { readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await indexStats(await readVisitor());
    return Response.json({
      status: "ok",
      index_chunks: stats.passages,
      documents: stats.documents,
      written_answers: geminiEnabled(),
    });
  } catch (error) {
    console.error("Health check failed", error);
    return Response.json({ status: "error", index_chunks: 0, documents: 0 }, { status: 503 });
  }
}
