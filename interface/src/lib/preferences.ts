import { cookies, headers } from "next/headers";
import { isLocale } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

/** Saved choice first, then the browser's language, then English. */
export async function readLocale(): Promise<Locale> {
  const saved = (await cookies()).get("la_locale")?.value;
  if (isLocale(saved)) return saved;
  const accepted = (await headers()).get("accept-language") ?? "";
  for (const part of accepted.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLocale(code)) return code;
  }
  return "en";
}

export async function readTheme(): Promise<"light" | "dark" | null> {
  const saved = (await cookies()).get("la_theme")?.value;
  return saved === "light" || saved === "dark" ? saved : null;
}
