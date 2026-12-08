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
          <p className="bg-house px-4 py-2 text-center text-sm font-semibold text-sun">{t.common.previewBanner}</p>
        )}
        <header className="z-40 bg-raised shadow-[var(--shadow-nav)] md:sticky md:top-0">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
            <Link href={`/${lang}`} className="inline-flex min-h-11 items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG, no optimisation needed */}
              <img src={brand.logo.src} alt={t.common.homeLink} width={brand.logo.width} height={brand.logo.height} />
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <LanguageSwitcher current={lang} label={t.common.languageLabel} />
              <Link href={`/${lang}/sign-in`} className="btn-outline btn-sm">{t.nav.signIn}</Link>
            </div>
          </div>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="on-dark bg-house text-white">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-[1fr_auto] sm:px-6">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG */}
              <img src={brand.logoOnDark.src} alt="" width={brand.logoOnDark.width} height={brand.logoOnDark.height} />
              <p className="mt-3 text-on-dark-soft">{t.footer.rights}</p>
            </div>
            <ul className="flex flex-wrap gap-x-6 sm:flex-col sm:gap-x-0">
              <li><Link href={`/${lang}/terms`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{t.footer.terms}</Link></li>
              <li><Link href={`/${lang}/privacy`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{t.footer.privacy}</Link></li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  );
}
