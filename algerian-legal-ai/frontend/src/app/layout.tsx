import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/readex-pro/index.css";
import "@fontsource-variable/stix-two-text/index.css";
import "@fontsource/amiri/400.css";
import "@fontsource/amiri/700.css";
import "./globals.css";
import { Header } from "@/components/header";
import { Providers } from "@/components/providers";
import { dirOf } from "@/lib/i18n";
import { readLocale, readTheme } from "@/lib/preferences";

const TITLES = {
  en: ["Legal AI Algeria", "Ask about Algerian law in Arabic, Darja, French or English and read the article that answers."],
  fr: ["Legal AI Algérie", "Interrogez la loi algérienne en arabe, en darja, en français ou en anglais et lisez l'article qui répond."],
  ar: ["Legal AI الجزائر", "اسأل عن القانون الجزائري بالعربية أو الدارجة أو الفرنسية أو الإنجليزية واقرأ المادة التي تجيب."],
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const [title, description] = TITLES[await readLocale()];
  return { title: { default: title, template: `%s · ${title}` }, description };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e4ebe5" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1713" },
  ],
};

/** Sets the theme before the first paint, so the page never flashes. */
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("la_theme")}catch(e){}
if(t!=="dark"&&t!=="light")t=document.documentElement.dataset.theme||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
document.documentElement.dataset.theme=t})()`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [locale, theme] = await Promise.all([readLocale(), readTheme()]);
  return (
    <html lang={locale} dir={dirOf(locale)} data-theme={theme ?? undefined} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers initialLocale={locale}>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
