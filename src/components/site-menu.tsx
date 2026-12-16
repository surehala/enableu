"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icon";

type MenuLink = { href: string; label: string; icon: string; external?: boolean };

// Icon-only disclosure button (its name comes from the hidden label) with the
// site's secondary pages. Escape and clicking outside close it.
export function SiteMenu({ label, links }: { label: string; links: MenuLink[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex size-12 items-center justify-center rounded-lg text-primary hover:text-brand aria-expanded:text-brand"
      >
        <Icon name={open ? "x" : "menu-2"} className="size-6" />
        <span className="sr-only">{label}</span>
      </button>
      <div
        ref={panel}
        id="site-menu"
        hidden={!open}
        className="card absolute right-0 top-[calc(100%+6px)] z-50 w-[min(20rem,calc(100vw-2rem))] p-2"
      >
        <ul>
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-ink hover:bg-mint"
                {...(l.external ? { target: "_blank", rel: "noopener" } : {})}
              >
                <Icon name={l.icon} className="size-5 text-primary" />
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
