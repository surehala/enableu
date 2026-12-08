import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Noto_Sans, Noto_Sans_Kannada, Noto_Sans_Devanagari } from "next/font/google";
import { locales } from "@/i18n/config";
import { brand } from "@/config/brand";
import { getMessages } from "@/i18n/dictionaries";
import { LanguageSwitcher } from "@/components/language-switcher";
import "../globals.css";

// Fonts that cover English, Kannada and Hindi, self-hosted by Next.js.
const latin = Noto_Sans({ subsets: ["latin"], variable: "--font-latin", display: "swap" });
const kannada = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--font-kannada", display: "swap" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", display: "swap" });

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = await getMessages(lang);
  return {
    title: { default: `${t.common.siteName}: ${t.common.tagline}`, template: `%s | ${t.common.siteName}` },
    description: t.home.heroBody,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])) },
    // Preview builds must not be indexed until the public launch is approved.
    robots: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: brand.themeColor, width: "device-width", initialScale: 1 };

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  const isPreview = process.env.NEXT_PUBLIC_APP_ENV !== "production";

  return (
    <html lang={lang} className={`${latin.variable} ${kannada.variable} ${devanagari.variable}`}>
      <body className="min-h-dvh flex flex-col [overflow-wrap:break-word]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-raised focus:px-4 focus:py-3 focus:text-ink focus:shadow"
        >
          {t.common.skipToContent}
        </a>
        {isPreview && (
          <p className="bg-sun-soft px-4 py-2 text-center text-sm text-ink">{t.common.previewBanner}</p>
        )}
        <header className="border-b border-line-soft bg-raised">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
            <Link href={`/${lang}`} className="inline-flex min-h-11 items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG, no optimisation needed */}
              <img src={brand.logo.src} alt={t.common.homeLink} width={brand.logo.width} height={brand.logo.height} />
            </Link>
            <LanguageSwitcher current={lang} label={t.common.languageLabel} />
          </div>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="border-t border-line-soft bg-raised">
          <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-ink-soft">
            <p>{t.footer.rights}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4">
              <li><Link href={`/${lang}/terms`} className="inline-flex min-h-11 items-center underline underline-offset-4">{t.footer.terms}</Link></li>
              <li><Link href={`/${lang}/privacy`} className="inline-flex min-h-11 items-center underline underline-offset-4">{t.footer.privacy}</Link></li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  );
}
