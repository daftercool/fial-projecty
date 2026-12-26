import { AskWorkspace } from "@/components/ask-workspace";
import { listDocuments } from "@/lib/library";
import { readVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? null;

export default async function AskPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  return (
    <AskWorkspace
      documents={await listDocuments(await readVisitor())}
      startWith={first(query.q)?.slice(0, 4000) ?? null}
      scopeSlug={first(query.in)}
    />
  );
}
