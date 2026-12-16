import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import { Noto_Sans_Kannada, Noto_Sans_Devanagari } from "next/font/google";
import { locales } from "@/i18n/config";
import { brand } from "@/config/brand";
import { operator } from "@/config/operator";
import { getMessages } from "@/i18n/dictionaries";
import { LanguageSwitcher } from "@/components/language-switcher";
import { NavList, SiteNav } from "@/components/site-nav";
import { SiteMenu } from "@/components/site-menu";
import "../globals.css";

// Manrope (Latin) and Kalam (founder quotes) ship with the app (SIL OFL).
// Noto covers Kannada and Hindi; Next.js self-hosts it at build time.
const latin = localFont({ src: "../fonts/manrope.woff2", variable: "--font-latin", weight: "200 800", display: "swap" });
const hand = localFont({ src: "../fonts/kalam.woff2", variable: "--font-hand-local", display: "swap" });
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
    icons: { icon: brand.icon, apple: "/brand/apple-touch-icon.png" },
    // Preview builds must not be indexed until the public launch is approved.
    robots: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: brand.themeColor, width: "device-width", initialScale: 1 };

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  const isPreview = process.env.NEXT_PUBLIC_APP_ENV !== "production";
  const feedbackUrl = process.env.NEXT_PUBLIC_FEEDBACK_URL;

  const nav = [
    { href: `/${lang}`, label: t.nav.home, icon: "home", match: ["/"] },
    { href: `/${lang}/find`, label: t.nav.find, icon: "search", match: ["/find", "/items", "/ask"] },
    { href: `/${lang}/give`, label: t.nav.give, icon: "gift", match: ["/give"] },
    { href: `/${lang}/activity`, label: t.nav.activity, icon: "arrows-exchange", match: ["/activity", "/handovers"] },
    { href: `/${lang}/account`, label: t.nav.account, icon: "user-heart", match: ["/account", "/sign-in", "/welcome"] },
  ];
  const menu = [
    { href: `/${lang}/terms`, label: t.footer.terms, icon: "file-description" },
    { href: `/${lang}/privacy`, label: t.footer.privacy, icon: "lock" },
    ...(operator.contactEmail ? [{ href: `mailto:${operator.contactEmail}`, label: t.nav.contact, icon: "mail" }] : []),
    ...(feedbackUrl ? [{ href: feedbackUrl, label: t.nav.feedback, icon: "message-circle", external: true }] : []),
  ];

  return (
    <html lang={lang} className={`${latin.variable} ${hand.variable} ${kannada.variable} ${devanagari.variable}`}>
      <body className="flex min-h-dvh flex-col [overflow-wrap:break-word]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-raised focus:px-4 focus:py-3 focus:text-ink focus:shadow"
        >
          {t.common.skipToContent}
        </a>
        {isPreview && (
          <p className="bg-house px-4 py-2 text-center text-sm font-semibold text-white">{t.common.previewBanner}</p>
        )}
        <header className="site-header">
          <div className="site-header-in">
            <Link href={`/${lang}`} className="inline-flex min-h-12 shrink-0 items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
              <img src={brand.logo.src} alt={t.common.homeLink} width={brand.logo.width} height={brand.logo.height} />
            </Link>
            <Suspense fallback={<NavList lang={lang} label={t.nav.main} items={nav} />}>
              <SiteNav lang={lang} label={t.nav.main} items={nav} />
            </Suspense>
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
              <LanguageSwitcher current={lang} label={t.common.languageLabel} />
              <SiteMenu label={t.nav.menu} links={menu} />
            </div>
          </div>
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="site-footer">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 px-4 py-6 sm:px-6">
            <Link href={`/${lang}/terms`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">{t.footer.terms}</Link>
            <Link href={`/${lang}/privacy`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">{t.footer.privacy}</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
