"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { HistoryDrawer } from "@/components/history-drawer";
import { Icon } from "@/components/icons";
import { usePreferences } from "@/components/providers";
import { LOCALES } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const LOCALE_LABEL: Record<Locale, { short: string; full: string }> = {
  en: { short: "EN", full: "English" },
  fr: { short: "FR", full: "Français" },
  ar: { short: "ع", full: "العربية" },
};

/** Tells the Ask page to start over, even when it is already on screen. */
export const NEW_QUESTION = "la:new-question";
export const startOver = () => window.dispatchEvent(new Event(NEW_QUESTION));

function LanguageSwitch() {
  const { locale, setLocale, t } = usePreferences();
  return (
    <div className="segment" role="group" aria-label={t.interfaceLanguage}>
      {LOCALES.map((code) => (
        <button key={code} type="button" lang={code} title={LOCALE_LABEL[code].full} aria-label={LOCALE_LABEL[code].full} aria-pressed={locale === code} onClick={() => setLocale(code)}>
          {LOCALE_LABEL[code].short}
        </button>
      ))}
    </div>
  );
}

function ThemeButton() {
  const { theme, toggleTheme, t } = usePreferences();
  const label = theme === "dark" ? t.theme.light : t.theme.dark;
  return (
    <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={label} title={label}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
}

export function Header() {
  const { t } = usePreferences();
  const pathname = usePathname();
  const history = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDialogElement>(null);

  const links = [
    { href: "/", label: t.nav.ask, active: pathname === "/" || pathname.startsWith("/c/") },
    { href: "/library", label: t.nav.library, active: pathname.startsWith("/library") },
    { href: "/topics", label: t.nav.topics, active: pathname.startsWith("/topics") },
    { href: "/docs", label: t.nav.api, active: pathname.startsWith("/docs") },
  ];

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-page focus:px-4 focus:py-2">
        {t.skip}
      </a>
      <header className="no-print sticky top-0 z-30 h-16 bg-desk">
        <div className="mx-auto flex h-full max-w-[1400px] items-center gap-2 px-4 lg:px-10">
          <Link href="/" onClick={startOver} className="flex items-center gap-2.5 rounded-lg">
            <span aria-hidden="true" className="relative grid size-9 place-items-center overflow-hidden rounded-[9px] bg-[#175c45] font-law text-[1.35rem] font-bold leading-none text-white">
              <span className="absolute inset-y-0 start-[5px] w-[2px] bg-white/30" />
              <span className="ps-1">§</span>
            </span>
            <span className="leading-[1.15]">
              <span className="block font-semibold tracking-[-0.01em]">{t.brand}</span>
              <span className="block text-[0.8125rem] text-ink-3">{t.country}</span>
            </span>
          </Link>

          <nav aria-label={t.nav.menu} className="ms-8 hidden h-full items-stretch gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={link.href === "/" ? startOver : undefined}
                aria-current={link.active ? "page" : undefined}
                className="relative flex items-center px-3 font-medium text-ink-2 transition-colors hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-3 aria-[current=page]:after:h-[3px] aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-brand"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-1.5">
            <button type="button" className="icon-btn" onClick={() => history.current?.showModal()} aria-label={t.nav.history} title={t.nav.history}>
              <Icon name="clock" />
            </button>
            <span className="hidden sm:contents">
              <ThemeButton />
            </span>
            <span className="hidden sm:block">
              <LanguageSwitch />
            </span>
            <button type="button" className="icon-btn md:!hidden" onClick={() => menu.current?.showModal()} aria-label={t.nav.menu}>
              <Icon name="menu" />
            </button>
          </div>
        </div>
      </header>

      <HistoryDrawer ref={history} />

      <dialog ref={menu} className="drawer" aria-label={t.nav.menu} onClick={(event) => event.target === menu.current && menu.current?.close()}>
        <div className="flex h-full flex-col gap-6 p-5">
          <div className="flex justify-end">
            <button type="button" className="icon-btn" onClick={() => menu.current?.close()} aria-label={t.close}>
              <Icon name="close" />
            </button>
          </div>
          <nav className="flex flex-col">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                onClick={() => {
                  if (link.href === "/") startOver();
                  menu.current?.close();
                }}
                className="border-b border-line-soft py-4 text-xl font-medium aria-[current=page]:text-brand"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto flex items-center justify-between">
            <LanguageSwitch />
            <ThemeButton />
          </div>
        </div>
      </dialog>
    </>
  );
}
