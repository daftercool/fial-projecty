"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { dictionaries, dirOf, isLocale, type Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

type Theme = "light" | "dark";

/* Preferences live in localStorage and in a cookie. The cookie lets the server
   render the right language; localStorage still works where cookies are blocked. */
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const chosen: { locale: Locale | null; theme: Theme | null } = { locale: null, theme: null };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  const secure = location.protocol === "https:" ? "; SameSite=None; Secure; Partitioned" : "; SameSite=Lax";
  document.cookie = `${key}=${value}; path=/; max-age=31536000${secure}`;
  listeners.forEach((listener) => listener());
}

interface Preferences {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: Dictionary;
  setLocale: (locale: Locale) => void;
  theme: Theme;
  toggleTheme: () => void;
}

const PreferencesContext = createContext<Preferences | null>(null);

export function Providers({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribe,
    () => {
      if (chosen.locale) return chosen.locale;
      const stored = read("la_locale");
      return isLocale(stored) ? stored : initialLocale;
    },
    () => initialLocale,
  );
  const theme = useSyncExternalStore<Theme>(
    subscribe,
    () => chosen.theme ?? (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => "light",
  );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirOf(locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    chosen.locale = next;
    save("la_locale", next);
  }, []);
  const toggleTheme = useCallback(() => {
    const next: Theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    chosen.theme = next;
    document.documentElement.dataset.theme = next;
    save("la_theme", next);
  }, []);

  const value = useMemo<Preferences>(
    () => ({ locale, dir: dirOf(locale), t: dictionaries[locale], setLocale, theme, toggleTheme }),
    [locale, theme, setLocale, toggleTheme],
  );
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): Preferences {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences must be used inside <Providers>");
  return value;
}
