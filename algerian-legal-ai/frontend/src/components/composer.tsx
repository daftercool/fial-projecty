"use client";

import { useEffect, useRef, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import type { DocumentSummary } from "@/lib/types";

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  busy: boolean;
  scope: DocumentSummary | null;
  onClearScope: () => void;
  size: "large" | "small";
}

export function Composer({ value, onChange, onSubmit, onStop, busy, scope, onClearScope, size }: ComposerProps) {
  const { t, locale } = usePreferences();
  const field = useRef<HTMLTextAreaElement>(null);
  const large = size === "large";

  // "/" jumps to the question from anywhere on the page.
  useEffect(() => {
    const focus = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || event.metaKey || event.ctrlKey || target.closest("input, textarea, [contenteditable]")) return;
      event.preventDefault();
      field.current?.focus();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onSubmit();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!busy) onSubmit();
  };

  return (
    <form
      onSubmit={submit}
      className={`rounded-2xl bg-page shadow-[0_1px_0_rgb(var(--shade)/0.14),0_22px_44px_-30px_rgb(var(--shade)/0.55)] ring-1 ring-line transition-shadow focus-within:ring-2 focus-within:ring-brand ${large ? "p-4 sm:p-5" : "p-2.5 ps-4"}`}
    >
      <div className={large ? "" : "flex items-end gap-2"}>
        <textarea
          ref={field}
          dir="auto"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={t.composer.label}
          placeholder={large ? t.composer.placeholder : t.composer.next}
          maxLength={4000}
          rows={large ? 2 : 1}
          enterKeyHint="send"
          className={`block w-full resize-none bg-transparent leading-normal outline-none [field-sizing:content] ${large ? "max-h-60 min-h-[4.2rem] text-[1.1875rem]" : "max-h-40 min-h-11 flex-1 py-2.5 text-base"}`}
        />
        <div className={`flex items-center gap-3 ${large ? "mt-3 justify-between" : "shrink-0"}`}>
          {large && (
            <span className="min-w-0">
              {scope ? <Scope document={scope} onClear={onClearScope} /> : <span className="text-[0.8125rem] text-ink-3">{[t.asked.ar, t.asked.darja, t.asked.fr, t.asked.en].join(" · ")}</span>}
            </span>
          )}
          {busy ? (
            <button type="button" className="btn btn-quiet shrink-0" onClick={onStop}>
              <Icon name="stop" size={16} fill="currentColor" />
              {t.composer.stop}
            </button>
          ) : (
            <button type="submit" className="btn btn-main shrink-0" disabled={!value.trim()} lang={locale}>
              {t.composer.ask}
              <Icon name="arrow" size={18} className="rtl:-scale-x-100" />
            </button>
          )}
        </div>
      </div>
      {!large && scope && (
        <div className="pb-1 pt-2">
          <Scope document={scope} onClear={onClearScope} />
        </div>
      )}
    </form>
  );
}

function Scope({ document, onClear }: { document: DocumentSummary; onClear: () => void }) {
  const { t, locale } = usePreferences();
  return (
    <span className="inline-flex max-w-full items-center gap-2 text-[0.8125rem]">
      <span aria-hidden="true" className="h-4 w-1.5 shrink-0 rounded-[2px]" style={{ background: document.color }} />
      <span className="shrink-0 text-ink-3">{t.composer.onlyIn}</span>
      <span className="truncate font-medium">{document.title[locale]}</span>
      <button type="button" onClick={onClear} className="-m-1.5 grid size-8 shrink-0 place-items-center rounded-md text-ink-3 hover:text-ink" aria-label={t.home.release} title={t.home.release}>
        <Icon name="close" size={15} />
      </button>
    </span>
  );
}
