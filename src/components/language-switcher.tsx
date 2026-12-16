"use client";

import { useRouter } from "next/navigation";
import { localeNames, locales } from "@/i18n/config";

// A compact dropdown, English first. Each option is marked with its own lang
// so screen readers pronounce it correctly. Changing it opens the same page
// in the chosen language.
export function LanguageSwitcher({ current, label }: { current: string; label: string }) {
  const router = useRouter();
  return (
    <div>
      <label htmlFor="lang-select" className="sr-only">{label}</label>
      <select
        id="lang-select"
        value={current}
        onChange={(e) => {
          const next = e.target.value;
          // Read the path when it is needed, so the header can be prerendered.
          const pathname = window.location.pathname + window.location.search;
          router.push(pathname.replace(new RegExp(`^/${current}(?=/|$)`), `/${next}`) || `/${next}`);
        }}
        className="min-h-11 max-w-full rounded-full border border-line bg-raised py-1 pl-3 pr-8 text-base"
      >
        {locales.map((l) => (
          <option key={l} value={l} lang={l}>{localeNames[l]}</option>
        ))}
      </select>
    </div>
  );
}
