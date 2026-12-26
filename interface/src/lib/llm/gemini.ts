/**
 * Optional written answers. Without GEMINI_API_KEY the app still works: it
 * quotes the articles instead of summarising them.
 */
const BASE_URL = process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta";
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.8-flash";
const TIMEOUT_MS = 45_000;

const apiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";

export const geminiEnabled = () => apiKey().length > 0;

interface Prompt {
  system: string;
  user: string;
  maxTokens?: number;
  json?: boolean;
}

interface GeminiChunk {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}

function requestBody({ system, user, maxTokens = 4096, json }: Prompt, store: boolean) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: {
      maxOutputTokens: maxTokens,
      ...(json ? { responseMimeType: "application/json" } : {}),
      ...(MODEL.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: "LOW" } } : {}),
    },
    // Legal questions can be sensitive: ask the API not to keep them.
    ...(store ? {} : { store: false }),
  };
}

async function call(method: string, prompt: Prompt): Promise<Response> {
  const send = (store: boolean) =>
    fetch(`${BASE_URL}/models/${MODEL}:${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
      body: JSON.stringify(requestBody(prompt, store)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  let response = await send(false);
  if (response.status === 400) {
    const detail = await response.text();
    // Older models reject the `store` field.
    if (!/store/i.test(detail)) throw new Error(`Gemini ${response.status}: ${detail.slice(0, 300)}`);
    response = await send(true);
  }
  if (!response.ok) throw new Error(`Gemini ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return response;
}

const textOf = (chunk: GeminiChunk) =>
  (chunk.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");

/** Yields the answer piece by piece. */
export async function* streamGemini(prompt: Prompt): AsyncGenerator<string> {
  const response = await call("streamGenerateContent?alt=sse", prompt);
  if (!response.body) throw new Error("Gemini returned an empty response");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value ?? "";
    const lines = buffer.split(/\r?\n/);
    buffer = done ? "" : (lines.pop() ?? "");
    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      const text = textOf(JSON.parse(payload) as GeminiChunk);
      if (text) yield text;
    }
    if (done) return;
  }
}

/** One-shot call that returns parsed JSON, or null when it cannot be read. */
export async function askGeminiForJson<T>(prompt: Omit<Prompt, "json">): Promise<T | null> {
  const response = await call("generateContent", { ...prompt, json: true });
  try {
    return JSON.parse(textOf((await response.json()) as GeminiChunk)) as T;
  } catch {
    return null;
  }
}
