import type { Messages } from "@/i18n/dictionaries";

/** Turns a database error code ("rate_limited: ...") into a translated, plain sentence. */
export function memberError(t: Messages, message: string | undefined): string {
  const code = (message ?? "").split(":")[0].trim() as keyof Messages["dbErrors"];
  if (code === "invalid_state" && /already/.test(message ?? "")) return t.dbErrors.already;
  if (code === "invalid_state" && /own listing/.test(message ?? "")) return t.dbErrors.own;
  return t.dbErrors[code] ?? t.dbErrors.generic;
}
