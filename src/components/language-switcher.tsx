import Link from "next/link";
import { localeNames, locales } from "@/i18n/config";

// Plain links (no JavaScript needed), each labelled in its own language and
// marked with lang so screen readers pronounce it correctly.
export function LanguageSwitcher({ current, label }: { current: string; label: string }) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-1">
        {locales.map((l) => (
          <li key={l}>
            <Link
              href={`/${l}`}
              lang={l}
              hrefLang={l}
              aria-current={l === current ? "page" : undefined}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-3 text-ink underline-offset-4 hover:underline aria-[current=page]:bg-sun-soft aria-[current=page]:font-semibold"
            >
              {localeNames[l]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
