"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { TurnView, type Turn } from "@/components/answer-view";
import { Composer } from "@/components/composer";
import { NEW_QUESTION } from "@/components/header";
import { usePreferences } from "@/components/providers";
import { ReaderPane } from "@/components/reader-pane";
import { Shelf } from "@/components/shelf";
import { useMedia } from "@/components/use-media";
import { ApiError, api, askStream } from "@/lib/client";
import { formatDate } from "@/lib/i18n";
import type { ChatMessage, Citation, Conversation, DocumentSummary, Locale, QuestionLanguage } from "@/lib/types";

/** One question per language, to show that any of them works. */
const EXAMPLES: { text: string; language: QuestionLanguage }[] = [
  { text: "How many days of annual leave do I get?", language: "en" },
  { text: "Le propriétaire peut-il vendre le logement pendant le bail ?", language: "fr" },
  { text: "شكون يدي الولاد بعد الطلاق؟", language: "darja" },
  { text: "كم تدوم مدة التوقيف للنظر؟", language: "ar" },
];
const EXAMPLE_ORDER: Record<Locale, QuestionLanguage[]> = {
  en: ["en", "fr", "darja", "ar"],
  fr: ["fr", "darja", "ar", "en"],
  ar: ["ar", "darja", "fr", "en"],
};

const WIDE = "(min-width: 1100px)";

function toTurns(messages: ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      turns.push({ key: message.id, question: message.content, language: message.language, answer: null, draft: null, error: null });
    } else if (turns.length) turns[turns.length - 1].answer = message;
  }
  return turns.filter((turn) => turn.answer);
}

interface AskWorkspaceProps {
  documents: DocumentSummary[];
  conversationId?: string;
  conversation?: Conversation | null;
  /** From links elsewhere in the app: ask this at once, in this text only. */
  startWith?: string | null;
  scopeSlug?: string | null;
}

export function AskWorkspace({ documents: initial, conversationId, conversation, startWith, scopeSlug }: AskWorkspaceProps) {
  const { t, locale } = usePreferences();
  const router = useRouter();
  const wide = useMedia(WIDE);
  const [documents, setDocuments] = useState(initial);
  const [turns, setTurns] = useState<Turn[]>(() => toTurns(conversation?.messages ?? []));
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [scopeId, setScopeId] = useState<string | null>(() => initial.find((document) => document.slug === scopeSlug)?.id ?? null);
  const [reading, setReading] = useState<Citation | null>(null);
  const activeId = useRef<string | null>(conversationId ?? null);
  const abort = useRef<AbortController | null>(null);
  const lastTurn = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const started = useRef(false);

  const scope = documents.find((document) => document.id === scopeId) ?? null;
  const ready = documents.filter((document) => document.status === "ready");

  const ask = useCallback(
    async (text: string, only: string | null) => {
      const question = text.trim();
      if (!question || abort.current) return;
      const key = `turn-${Date.now()}`;
      const controller = new AbortController();
      abort.current = controller;
      setBusy(true);
      setValue("");
      setReading(null);
      setTurns((list) => [
        ...list.filter((turn) => !turn.error || turn.question !== question),
        { key, question, language: null, answer: null, draft: null, error: null },
      ]);

      const update = (change: Partial<Turn>) =>
        setTurns((list) => list.map((turn) => (turn.key === key ? { ...turn, ...change } : turn)));
      let settled = false;
      let draft = null as Turn["draft"];
      try {
        const body = { message: question, conversationId: activeId.current, documentIds: only ? [only] : [], locale };
        for await (const event of askStream(body, controller.signal)) {
          if (event.type === "start") {
            activeId.current = event.conversationId;
            update({ language: event.language });
            window.history.replaceState(null, "", `/c/${event.conversationId}`);
            document.title = event.title;
          } else if (event.type === "sources") {
            draft = { citations: event.citations, text: "" };
            update({ draft });
          } else if (event.type === "delta") {
            draft = { citations: draft?.citations ?? [], text: (draft?.text ?? "") + event.text };
            update({ draft });
          } else if (event.type === "done") {
            settled = true;
            update({ answer: event.message, draft: null, language: event.message.language });
            const first = event.message.citations[0];
            if (first && !event.message.abstained && window.matchMedia(WIDE).matches) setReading(first);
          } else {
            settled = true;
            update({ error: event.message, draft: null });
          }
        }
        if (!settled) update({ error: t.errors.network, draft: null });
      } catch (error) {
        if (controller.signal.aborted) setTurns((list) => list.filter((turn) => turn.key !== key));
        else update({ error: error instanceof ApiError ? error.message : t.errors.network, draft: null });
      } finally {
        abort.current = null;
        setBusy(false);
      }
    },
    [locale, t],
  );

  // Files belong to this browser, which the server may not know yet when cookies are blocked.
  useEffect(() => {
    api<{ documents: DocumentSummary[] }>("/api/documents")
      .then(({ documents: list }) => {
        setDocuments(list);
        if (scopeSlug) setScopeId(list.find((document) => document.slug === scopeSlug)?.id ?? null);
      })
      .catch(() => undefined);
  }, [scopeSlug]);

  useEffect(() => {
    if (!conversationId || conversation) return;
    api<{ conversation: Conversation }>(`/api/conversations/${conversationId}`)
      .then((data) => setTurns(toTurns(data.conversation.messages)))
      .catch(() => setMissing(true));
  }, [conversationId, conversation]);

  // A question passed in the address is asked once, then removed from it.
  useEffect(() => {
    if (!startWith || started.current) return;
    started.current = true;
    window.history.replaceState(null, "", "/");
    void ask(startWith, initial.find((document) => document.slug === scopeSlug)?.id ?? null);
  }, [startWith, scopeSlug, initial, ask]);

  useEffect(() => {
    const reset = () => {
      abort.current?.abort();
      activeId.current = null;
      setTurns([]);
      setReading(null);
      setScopeId(null);
      setValue("");
      setMissing(false);
    };
    window.addEventListener(NEW_QUESTION, reset);
    return () => window.removeEventListener(NEW_QUESTION, reset);
  }, []);

  // Keep the newest question at the top, also after the answer changes the layout.
  const newest = turns.at(-1);
  const newestKey = newest?.key;
  const newestSettled = Boolean(newest?.answer ?? newest?.error);
  useEffect(() => {
    if (newestKey) lastTurn.current?.scrollIntoView({ block: "start" });
  }, [newestKey, newestSettled]);

  useEffect(() => {
    if (!reading) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && !document.querySelector("dialog[open]") && setReading(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [reading]);

  // On small screens the text opens over the page.
  useEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    if (reading && !wide && !dialog.open) dialog.showModal();
    if ((!reading || wide) && dialog.open) dialog.close();
  }, [reading, wide]);

  const composer = (size: "large" | "small") => (
    <Composer
      size={size}
      value={value}
      onChange={setValue}
      onSubmit={() => void ask(value, scopeId)}
      onStop={() => abort.current?.abort()}
      busy={busy}
      scope={scope}
      onClearScope={() => setScopeId(null)}
    />
  );

  if (missing) {
    return (
      <main id="main" className="mx-auto max-w-xl px-5 py-24">
        <h1 className="text-3xl font-semibold tracking-[-0.02em]">{t.errors.notFound}</h1>
        <p className="mt-3 text-ink-2">{t.errors.notFoundHint}</p>
        <Link href="/" onClick={() => setMissing(false)} className="btn btn-main mt-7">
          {t.errors.home}
        </Link>
      </main>
    );
  }

  if (!turns.length) {
    const order = EXAMPLE_ORDER[locale];
    const examples = [...EXAMPLES].sort((a, b) => order.indexOf(a.language) - order.indexOf(b.language));
    return (
      <main id="main" className="flex min-h-[calc(100dvh-4rem)] flex-col">
        <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col justify-center px-5 pb-5 pt-7 lg:px-10">
          <h1 className="text-[clamp(2.1rem,4.3vw,3.65rem)] font-semibold leading-[1.08] tracking-[-0.035em] rtl:leading-[1.35] rtl:tracking-normal">
            {t.home.line1}
            <br />
            {t.home.line2}
          </h1>
          <p className="mt-4 text-[1.0625rem] text-ink-2">{t.home.intro}</p>
          <div className="mt-7 grid gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <div>
              {composer("large")}
              <p className="mt-3 text-[0.8125rem] text-ink-3">{t.composer.note}</p>
            </div>
            <section aria-labelledby="often">
              <h2 id="often" className="font-semibold">
                {t.home.often}
              </h2>
              <ul className="divide-y divide-line">
                {examples.map((example) => (
                  <li key={example.text}>
                    <button type="button" onClick={() => void ask(example.text, scopeId)} className="group flex w-full items-baseline justify-between gap-4 py-3 text-start">
                      <span dir="auto" className="flex-1 leading-snug underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-brand">
                        {example.text}
                      </span>
                      <span className="shrink-0 text-[0.8125rem] text-ink-3">{t.asked[example.language]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        <section aria-label={t.home.shelf} className="pt-2">
          <Shelf
            arrive
            documents={ready}
            selected={scopeId}
            onSelect={(document) => setScopeId((id) => (id === document.id ? null : document.id))}
            onAdd={() => router.push("/library#add")}
          />
          <div className="mx-auto min-h-[5.5rem] max-w-[1400px] px-5 py-4 text-[0.875rem] lg:px-10" aria-live="polite">
            {scope ? (
              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                <strong className="text-base">{scope.title[locale]}</strong>
                {scope.reference && <span className="text-ink-2">{scope.reference[locale]}</span>}
                {scope.asOf && <span className="text-ink-3">{t.asOf(formatDate(scope.asOf, locale))}</span>}
                <span className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                  <span className="text-ink-2">{t.home.only}</span>
                  <Link href={`/library/${scope.slug}`} className="link">
                    {t.home.read}
                  </Link>
                  <button type="button" className="link" onClick={() => setScopeId(null)}>
                    {t.home.release}
                  </button>
                </span>
              </div>
            ) : (
              <p className="max-w-[88ch] text-ink-2">{t.home.legend}</p>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main id="main" className={`h-[calc(100dvh-4rem)] ${reading && wide ? "grid grid-cols-[minmax(0,1fr)_minmax(430px,44%)]" : ""}`}>
      <div className="flex h-full min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[800px] divide-y divide-line px-5 lg:px-10">
            {turns.map((turn, index) => (
              <div key={turn.key} ref={index === turns.length - 1 ? lastTurn : undefined} className={index > 0 && index === turns.length - 1 ? "min-h-[calc(100dvh-13rem)]" : undefined}>
                <TurnView
                  turn={turn}
                  documents={ready}
                  searched={scope ? 1 : ready.length}
                  openId={reading?.passage_id ?? null}
                  onOpen={setReading}
                  onAsk={(question) => void ask(question, scopeId)}
                  onRetry={() => void ask(turn.question, scopeId)}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="mx-auto w-full max-w-[800px] shrink-0 px-4 pb-3 pt-2 lg:px-10">
          {composer("small")}
          <p className="mt-2 px-1 text-[0.75rem] leading-snug text-ink-3">{t.composer.note}</p>
        </div>
      </div>
      {reading && wide && (
        <div className="slide-in h-full min-h-0 border-s border-line">
          <ReaderPane key={reading.passage_id} citation={reading} onClose={() => setReading(null)} />
        </div>
      )}
      <dialog ref={sheet} className="drawer !w-screen" onClose={() => setReading(null)} aria-label={t.reader.title}>
        {reading && !wide && <ReaderPane key={reading.passage_id} citation={reading} onClose={() => setReading(null)} />}
      </dialog>
    </main>
  );
}
