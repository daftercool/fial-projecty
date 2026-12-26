"use client";

import Link from "next/link";
import { usePreferences } from "@/components/providers";

export function NotFoundMessage() {
  const { t } = usePreferences();
  return (
    <main id="main" className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-semibold tracking-[-0.02em]">{t.errors.notFound}</h1>
      <div className="mt-7 flex gap-3">
        <Link href="/" className="btn btn-main">{t.errors.home}</Link>
        <Link href="/library" className="btn btn-quiet">{t.nav.library}</Link>
      </div>
    </main>
  );
}

export function ErrorMessage({ retry }: { retry: () => void }) {
  const { t } = usePreferences();
  return (
    <main id="main" className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-semibold tracking-[-0.02em]">{t.errors.broken}</h1>
      <p className="mt-3 text-ink-2">{t.errors.brokenHint}</p>
      <button type="button" onClick={retry} className="btn btn-main mt-7">{t.thread.retry}</button>
    </main>
  );
}
