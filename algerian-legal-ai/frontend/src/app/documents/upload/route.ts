import { MAX_BYTES, storeUpload, UploadError } from "@/lib/ingest";
import { allow, problem, requireVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Step 1: reads a file and keeps its text until it is indexed. */
export async function POST(request: Request) {
  const visitorId = await requireVisitor();
  if (!allow(`upload:${visitorId}`, 30, 10 * 60_000)) return problem("Too many uploads. Try again in a few minutes.", 429);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 100_000) return problem("This file is larger than 15 MB.", 413);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return problem('Send the file in a form field named "file".', 422);

  try {
    const document = await storeUpload(visitorId, file);
    return Response.json({
      filename: document.filename,
      document_id: document.id,
      size_bytes: document.sizeBytes,
      pages: document.pageCount,
    });
  } catch (error) {
    if (error instanceof UploadError) return problem(error.message, 422);
    console.error("Upload failed", error);
    return problem("The file could not be read. Try again.", 500);
  }
}
