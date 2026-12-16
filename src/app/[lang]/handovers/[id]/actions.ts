"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const PLACES = ["donor_home", "public_place", "partner_centre", "other"];

async function run(lang: string, exchangeId: string, okCode: string, call: (db: Awaited<ReturnType<typeof createSupabaseServerClient>>) => PromiseLike<{ error: { message: string } | null }>) {
  const back = `/${lang}/handovers/${exchangeId}`;
  if (!(await getCurrentUser())) redirect(`/${lang}/sign-in?next=${encodeURIComponent(back)}`);
  const db = await createSupabaseServerClient();
  const { error } = await call(db);
  redirect(`${back}?${error ? `err=${encodeURIComponent(error.message.split(":")[0])}` : `ok=${okCode}`}`);
}

export async function shareContact(lang: string, id: string) {
  await run(lang, id, "shared", (db) => db.rpc("agree_to_contact", { p_exchange_id: id, p_via_coordinator: false }));
}
export async function askCoordinator(lang: string, id: string) {
  await run(lang, id, "coordinator", (db) => db.rpc("agree_to_contact", { p_exchange_id: id, p_via_coordinator: true }));
}
export async function planHandover(lang: string, id: string, f: FormData) {
  const place = String(f.get("place") ?? "");
  const date = String(f.get("date") ?? "");
  if (!PLACES.includes(place) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) redirect(`/${lang}/handovers/${id}?err=plan_missing`);
  await run(lang, id, "planned", (db) => db.rpc("plan_handover", { p_exchange_id: id, p_place: place, p_date: date }));
}
export async function confirmHandover(lang: string, id: string, f: FormData) {
  const total = Number(f.get("total") ?? 0);
  const ticked = f.getAll("check").length;
  if (ticked < total || f.get("done") !== "on") redirect(`/${lang}/handovers/${id}?err=checklist`);
  await run(lang, id, "confirmed", (db) => db.rpc("confirm_handover", { p_exchange_id: id, p_checklist_done: true }));
}
export async function cancelHandover(lang: string, id: string, f: FormData) {
  const outcome = f.get("outcome") === "no_show" ? "no_show" : "cancelled";
  const reason = String(f.get("reason") ?? "").trim().slice(0, 500) || null;
  await run(lang, id, "cancelled", (db) => db.rpc("cancel_exchange", { p_exchange_id: id, p_outcome: outcome, p_reason: reason }));
}
