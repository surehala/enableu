import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase/server";
import { requireStaff } from "./auth";

/** Plain-English messages for database error codes, shown to coordinators. */
const MESSAGES: Record<string, string> = {
  forbidden: "You don't have permission to do that.",
  not_found: "That record no longer exists or was changed by someone else.",
  invalid_state: "That record has moved on since you opened the page. Refresh and try again.",
  invalid_input: "Some details are missing or not valid.",
  pathway_blocked: "Referral-only items can't be approved for direct exchange.",
  review_pathway_disabled: "This category needs a qualified review, and review transfers are switched off.",
  review_required: "This item needs a passed inspection before the handover can be confirmed.",
  consent_required: "Please confirm you read the consent statement to the person.",
  consent_withdrawn: "This person has withdrawn consent. Nothing new can be added for them.",
  duplicate: "This phone number is already on the list.",
  locked_flag: "This switch is locked. It can only be turned on after a reviewed change, not from the console.",
  signoff_required: "Making a category DIRECT needs the name of the advisor who approved it.",
  weekly_cap_reached: "The weekly listing limit has been reached.",
  rate_limited: "Too many attempts. Please wait a moment.",
};

export function explainDbError(message: string | undefined): string {
  if (!message) return "Something went wrong. Please try again.";
  const code = message.split(":")[0].trim();
  const detail = message.includes(":") ? message.slice(message.indexOf(":") + 1).trim() : "";
  const base = MESSAGES[code] ?? "Something went wrong. Please try again.";
  return detail && !MESSAGES[detail] && code !== "locked_flag" && code !== "signoff_required" ? `${base} (${detail})` : base;
}

/** Runs a staff action and returns to the page with a result banner. */
export async function staffAction(
  back: string,
  run: (db: Awaited<ReturnType<typeof createSupabaseServerClient>>) => PromiseLike<{ error: { message: string } | null }>,
  okMessage: string,
): Promise<never> {
  await requireStaff();
  const db = await createSupabaseServerClient();
  const { error } = await run(db);
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}${error ? "error" : "ok"}=${encodeURIComponent(error ? explainDbError(error.message) : okMessage)}`);
}

export function field(form: FormData, name: string): string {
  return String(form.get(name) ?? "").trim();
}
