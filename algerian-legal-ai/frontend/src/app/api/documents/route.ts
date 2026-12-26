import { listDocuments } from "@/lib/library";
import { readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ documents: await listDocuments(await readVisitor()) });
}
