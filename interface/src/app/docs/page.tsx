import type { Metadata } from "next";
import { ApiDocs } from "@/components/api-docs";

export const metadata: Metadata = { title: "API" };

export default function DocsPage() {
  return <ApiDocs />;
}
