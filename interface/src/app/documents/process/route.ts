import { indexUpload, UploadError } from "@/lib/ingest";
import { toSummary } from "@/lib/library";
import type { DocumentSummary } from "@/lib/types";
import { problem, requireVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Step 2: splits uploaded files into passages and makes them searchable. */
export async function POST(request: Request) {
  const visitorId = await requireVisitor();
  const body = (await request.json().catch(() => null)) as { filenames?: unknown; is_synthetic?: unknown } | null;
  const filenames = Array.isArray(body?.filenames)
    ? body.filenames.filter((name): name is string => typeof name === "string").slice(0, 20)
    : [];
  if (!filenames.length) return problem('Send a JSON body with "filenames".', 422);

  const processed: string[] = [];
  const failed: Record<string, string> = {};
  const documents: DocumentSummary[] = [];
  for (const filename of filenames) {
    try {
      const document = await indexUpload(visitorId, filename, body?.is_synthetic === true);
      processed.push(filename);
      documents.push(toSummary(document));
    } catch (error) {
      if (!(error instanceof UploadError)) console.error("Indexing failed", error);
      failed[filename] = error instanceof UploadError ? error.message : "This file could not be indexed.";
    }
  }
  const n_chunks = documents.reduce((sum, document) => sum + document.passageCount, 0);
  return Response.json({ processed, failed, n_chunks, documents });
}
