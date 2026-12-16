"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";

type Item = { href: string; label: string; icon: string; match: string[] };

// Main navigation: a bottom tab bar on phones, inline in the header from 900px.
// One element in the DOM, so screen readers and keyboards meet it once.
export function SiteNav({ lang, label, items }: { lang: string; label: string; items: Item[] }) {
  const pathname = usePathname();
  const rest = pathname.replace(new RegExp(`^/${lang}`), "") || "/";
  const current = (it: Item) =>
    it.match.some((m) => (m === "/" ? rest === "/" : rest === m || rest.startsWith(`${m}/`)));
  return (
    <nav aria-label={label} className="site-nav">
      <ul>
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href} aria-current={current(it) ? "page" : undefined}>
              <Icon name={it.icon} />
              <span>{it.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
