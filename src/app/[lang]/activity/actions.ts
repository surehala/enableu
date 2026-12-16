"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Small button actions on My activity. Each returns to the page with a short
// result code (?ok= or ?err=) that the page turns into a translated message.

async function run(lang: string, okCode: string, call: (db: Awaited<ReturnType<typeof createSupabaseServerClient>>) => PromiseLike<{ error: { message: string } | null; data?: unknown }>, after?: (data: unknown) => string | null) {
  if (!(await getCurrentUser())) redirect(`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/activity`)}`);
  const db = await createSupabaseServerClient();
  const { error, data } = await call(db);
  if (error) redirect(`/${lang}/activity?err=${encodeURIComponent(error.message.split(":")[0])}`);
  const next = after?.(data);
  redirect(next ?? `/${lang}/activity?ok=${okCode}`);
}

const id = (f: FormData, k = "id") => String(f.get(k) ?? "");

export async function acceptInterest(lang: string, f: FormData) {
  await run(lang, "accepted", (db) => db.rpc("respond_to_interest", { p_interest_id: id(f), p_accept: true }),
    (exchangeId) => (typeof exchangeId === "string" ? `/${lang}/handovers/${exchangeId}?ok=accepted` : null));
}
export async function declineInterest(lang: string, f: FormData) {
  await run(lang, "declined", (db) => db.rpc("respond_to_interest", { p_interest_id: id(f), p_accept: false }));
}
export async function withdrawListing(lang: string, f: FormData) {
  await run(lang, "listingWithdrawn", (db) => db.rpc("withdraw_listing", { p_listing_id: id(f) }));
}
export async function resubmitListing(lang: string, f: FormData) {
  await run(lang, "resubmitted", (db) => db.rpc("submit_listing", { p_listing_id: id(f) }));
}
export async function withdrawRequest(lang: string, f: FormData) {
  await run(lang, "requestWithdrawn", (db) => db.rpc("withdraw_request", { p_request_id: id(f) }));
}
