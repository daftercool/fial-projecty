"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { usePreferences } from "@/components/providers";
import { api } from "@/lib/client";

interface Endpoint {
  method: "GET" | "POST" | "DELETE";
  path: string;
  about: ReactNode;
  request?: string;
  response: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: "POST",
    path: "/chat",
    about: (
      <>
        Answers a question in Arabic, Darja, French or English. <code>abstained</code> is true when no text supports an answer.
        Send <code>conversation_id</code> to ask a follow-up, or <code>document_ids</code> to search some texts only.
      </>
    ),
    request: `curl -X POST "$HOST/chat" \\
  -H "Content-Type: application/json" \\
  -H "X-Visitor: $VISITOR" \\
  -d '{"message": "How long is annual leave?"}'`,
    response: `{
  "reply": "What the law says:\\nLaw 90-11, Art. 41: « Le congé rémunéré est calculé… »",
  "language": "en",
  "abstained": false,
  "rag_used": true,
  "gemini_used": false,
  "citations": [
    {
      "title": "Labour Relations",
      "article_number": "41",
      "snippet": "Le congé rémunéré est calculé à raison de deux jours et demi…",
      "label": "Art. 41",
      "lang": "fr",
      "document_slug": "travail",
      "as_of": "2022-07-20",
      "stale_since": null,
      "highlights": [[0, 168]]
    }
  ],
  "conversation_id": "5b0c…",
  "message_id": "e1a7…"
}`,
  },
  {
    method: "POST",
    path: "/documents/upload",
    about: "Reads a PDF, Word, text or Markdown file of up to 15 MB. The file is searchable after the next step.",
    request: `curl -X POST "$HOST/documents/upload" \\
  -H "X-Visitor: $VISITOR" \\
  -F "file=@lease.pdf"`,
    response: `{ "filename": "lease.pdf", "document_id": "9d2f…", "size_bytes": 84211, "pages": 4 }`,
  },
  {
    method: "POST",
    path: "/documents/process",
    about: "Splits uploaded files into articles or passages and indexes them.",
    request: `curl -X POST "$HOST/documents/process" \\
  -H "Content-Type: application/json" \\
  -H "X-Visitor: $VISITOR" \\
  -d '{"filenames": ["lease.pdf"], "is_synthetic": false}'`,
    response: `{ "processed": ["lease.pdf"], "failed": {}, "n_chunks": 18, "documents": [ … ] }`,
  },
  {
    method: "GET",
    path: "/health",
    about: "Says whether the index is ready and how many passages it holds.",
    response: `{ "status": "ok", "index_chunks": 3899, "documents": 9, "written_answers": false }`,
  },
  {
    method: "GET",
    path: "/api/search?q=article%2039",
    about: (
      <>
        Finds articles without composing an answer. Add <code>limit</code> (up to 30) or <code>document</code> to narrow it.
      </>
    ),
    response: `{ "results": [ { "label": "Art. 39", "document_slug": "travail", "text": "…" } ] }`,
  },
  {
    method: "GET",
    path: "/api/documents",
    about: "Lists the laws, followed by the files that belong to the X-Visitor id.",
    response: `{ "documents": [ { "slug": "civil", "articleCount": 1050, "asOf": "2007-05-13" } ] }`,
  },
  {
    method: "GET",
    path: "/api/documents/civil/articles?around=467&after=3",
    about: "Returns articles with their French and Arabic versions side by side.",
    response: `{ "articles": [ { "key": "467", "sides": { "fr": { … }, "ar": { … } } } ], "hasBefore": true, "hasAfter": true }`,
  },
  {
    method: "DELETE",
    path: "/api/documents/{slug}",
    about: "Deletes a file you uploaded.",
    response: `{ "deleted": "9d2f…" }`,
  },
];

const Code = ({ children }: { children: string }) => (
  <pre tabIndex={0} className="overflow-x-auto rounded-lg bg-[#13211a] p-4 font-mono text-[0.8125rem] leading-relaxed text-[#dfeae3]">{children}</pre>
);

export function ApiDocs() {
  const { t } = usePreferences();
  return (
    <main id="main" className="mx-auto max-w-[1400px] px-5 pb-24 pt-8 lg:px-10">
      <h1 className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.03em]">{t.api.title}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-2">{t.api.intro}</p>

      <div lang="en" dir="ltr" className="[&_code]:rounded [&_code]:bg-desk-deep [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em]">
        <TryIt />
        <section className="grid gap-x-16 gap-y-4 border-b border-line py-10 lg:grid-cols-2">
          <h2 className="text-xl font-semibold">Before you start</h2>
          <div className="space-y-3 text-ink-2">
            <p>
              Uploaded files and conversations belong to a visitor id. Send any UUID of your own in the <code>X-Visitor</code> header, and use
              the same one each time. Without it, a cookie is set instead.
            </p>
            <p>
              Errors return a status of 4xx or 5xx with <code>{'{ "detail": "…" }'}</code>. Each visitor can ask 40 questions in five minutes.
            </p>
          </div>
        </section>
        {ENDPOINTS.map((endpoint) => (
          <section key={`${endpoint.method} ${endpoint.path}`} className="grid gap-x-16 gap-y-4 border-b border-line py-10 last:border-0 lg:grid-cols-2">
            <div>
              <h2 className="break-all font-mono text-[1.0625rem] font-semibold">
                <span className="text-brand">{endpoint.method}</span> {endpoint.path}
              </h2>
              <p className="mt-3 max-w-[60ch] text-ink-2">{endpoint.about}</p>
            </div>
            <div className="min-w-0 space-y-3">
              {endpoint.request && <Code>{endpoint.request}</Code>}
              <Code>{endpoint.response}</Code>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}

/** Sends a real request, so the shape of the answer is not a surprise. */
function TryIt() {
  const [message, setMessage] = useState("Quelle est la durée légale du travail ?");
  const [output, setOutput] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const started = performance.now();
    const body = await api<unknown>("/chat", { method: "POST", body: JSON.stringify({ message }) }).catch((error: Error) => ({ detail: error.message }));
    setOutput(`// ${Math.round(performance.now() - started)} ms\n${JSON.stringify(body, null, 2)}`);
    setBusy(false);
  };

  return (
    <section className="grid gap-x-16 gap-y-4 border-b border-line py-10 lg:grid-cols-2">
      <div>
        <h2 className="text-xl font-semibold">Try it</h2>
        <p className="mb-4 mt-2 max-w-[60ch] text-ink-2">
          This sends a real <code>POST /chat</code> request from your browser.
        </p>
        <form onSubmit={send} className="flex gap-2">
          <input aria-label="Message" dir="auto" value={message} onChange={(event) => setMessage(event.target.value)} required maxLength={4000} className="field" />
          <button type="submit" className="btn btn-main shrink-0" disabled={busy}>{busy ? "Sending" : "Send"}</button>
        </form>
      </div>
      <div className="min-w-0">
        <pre tabIndex={0} className="max-h-96 min-h-32 overflow-auto rounded-lg bg-[#13211a] p-4 font-mono text-[0.8125rem] leading-relaxed text-[#dfeae3]" aria-live="polite">
          {output ?? "// The JSON response will appear here."}
        </pre>
      </div>
    </section>
  );
}
