import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import en from "./messages/en.json";

export type Messages = typeof en;

const loaders: Record<Locale, () => Promise<Messages>> = {
  en: async () => en,
  kn: () => import("./messages/kn.json").then((m) => m.default as Messages),
  hi: () => import("./messages/hi.json").then((m) => m.default as Messages),
};

export async function getMessages(locale: string): Promise<Messages> {
  if (!isLocale(locale)) notFound();
  return loaders[locale]();
}

/** Fill {placeholders} in a message. */
export function format(message: string, values: Record<string, string | number>): string {
  return message.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
