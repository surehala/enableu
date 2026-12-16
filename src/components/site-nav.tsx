"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icon";

type Item = { href: string; label: string; icon: string; match: string[] };

// Main navigation: a bottom tab bar on phones, inline in the header from 900px.
// One element in the DOM, so screen readers and keyboards meet it once.
export function SiteNav({ lang, label, items }: { lang: string; label: string; items: Item[] }) {
  const pathname = usePathname();
  return <NavList lang={lang} label={label} items={items} pathname={pathname} />;
}

/** The same list without the current page marked, used while the path is not known yet. */
export function NavList({ lang, label, items, pathname }: { lang: string; label: string; items: Item[]; pathname?: string }) {
  const rest = pathname ? pathname.replace(new RegExp(`^/${lang}`), "") || "/" : null;
  const current = (it: Item) =>
    rest !== null &&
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
