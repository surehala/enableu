import { isLocale } from "@/i18n/config";

/**
 * Only allow redirects back to our own pages ("/en/...", "/kn/...", "/hi/...").
 * Blocks open redirects such as "//evil.example" or "https://...".
 */
export function safeNext(value: unknown, lang: string): string {
  const fallback = `/${lang}/account`;
  if (typeof value !== "string" || value.length > 200) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  const first = value.split(/[/?#]/)[1];
  return isLocale(first) ? value : fallback;
}
