import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import en from "./messages/en.json";
import { brand } from "@/config/brand";

export type Messages = typeof en;

const loaders: Record<Locale, () => Promise<Messages>> = {
  en: async () => en,
  kn: () => import("./messages/kn.json").then((m) => m.default as Messages),
  hi: () => import("./messages/hi.json").then((m) => m.default as Messages),
};

export async function getMessages(locale: string): Promise<Messages> {
  if (!isLocale(locale)) notFound();
  return withBrand(await loaders[locale]());
}

/** Fill in the app name everywhere, so a rename touches only src/config/brand.ts. */
function withBrand<T>(value: T): T {
  if (typeof value === "string") return value.replaceAll("{appName}", brand.name) as T;
  if (Array.isArray(value)) return value.map(withBrand) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withBrand(v)])) as T;
  }
  return value;
}

/** Fill {placeholders} in a message. */
export function format(message: string, values: Record<string, string | number>): string {
  return message.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
