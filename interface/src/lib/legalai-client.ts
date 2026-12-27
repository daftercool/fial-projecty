export interface LegalAICitation {
  chunk_id: string;
  title: string;
  article_number: string | null;
  snippet: string;
  score: number;
}

export interface LegalAIAnswer {
  answer: string;
  abstained: boolean;
  confidence: number;
  generator: string;
  citations: LegalAICitation[];
  method: string;
  language: string;
  latency_ms: number;
}

export interface LegalAIRetrievalHit {
  chunk: { chunk_id: string };
  score: number;
  method: string;
}

function apiUrl(path: string): string {
  const base = process.env.LEGALAI_API_URL?.replace(/\/$/, "");
  if (!base) throw new Error("LEGALAI_API_URL is not configured.");
  return `${base}${path}`;
}

async function postJson<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (error) {
    throw new Error(`Legal AI backend unavailable: ${error instanceof Error ? error.message : "request failed"}`);
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`Legal AI backend returned ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  return (await response.json()) as T;
}

export function queryLegalAI(query: string, method = process.env.LEGALAI_RETRIEVAL_METHOD ?? "bm25") {
  return postJson<LegalAIAnswer>("/api/v1/rag/query", { query, top_k: 5, method }, 60_000);
}

export function searchLegalAI(query: string, topK: number, method = process.env.LEGALAI_RETRIEVAL_METHOD ?? "bm25") {
  return postJson<LegalAIRetrievalHit[]>("/api/v1/retrieval/search", { query, top_k: topK, method }, 30_000);
}
