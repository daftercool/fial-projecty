import { deleteUpload, findDocument } from "@/lib/library";
import { problem, readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Context) {
  const document = await findDocument((await params).slug, await readVisitor());
  return document ? Response.json({ document }) : problem("This text was not found.", 404);
}

/** Removes a file the visitor added. The laws themselves cannot be deleted. */
export async function DELETE(_request: Request, { params }: Context) {
  const visitorId = await readVisitor();
  const document = visitorId ? await findDocument((await params).slug, visitorId) : null;
  if (!visitorId || !document || !(await deleteUpload(document.id, visitorId))) {
    return problem("This document was not found.", 404);
  }
  return Response.json({ deleted: document.id });
}
