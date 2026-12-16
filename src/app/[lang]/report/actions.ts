"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { REPORT_REASONS } from "@/lib/reports";

const TARGETS = ["listing", "exchange"] as const;

export async function sendReport(lang: string, f: FormData) {
  const type = String(f.get("type") ?? "");
  const id = String(f.get("id") ?? "");
  const reason = String(f.get("reason") ?? "");
  const details = String(f.get("details") ?? "").trim().slice(0, 1000);
  const back = `/${lang}/report?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`;
  if (!(await getCurrentUser())) redirect(`/${lang}/sign-in?next=${encodeURIComponent(back)}`);
  if (!TARGETS.includes(type as never) || !/^[0-9a-f-]{36}$/i.test(id)) redirect(`${back}&err=not_found`);
  if (!REPORT_REASONS.includes(reason as never)) redirect(`${back}&err=reason`);
  const db = await createSupabaseServerClient();
  const { error } = await db.rpc("submit_report", { p_target_type: type, p_target_id: id, p_reason: reason, p_details: details || null });
  if (error) redirect(`${back}&err=${encodeURIComponent(error.message.split(":")[0])}`);
  redirect(`/${lang}/report?sent=1`);
}
