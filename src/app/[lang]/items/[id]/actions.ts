"use server";

import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { memberError } from "@/lib/member-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/forms";

export async function requestItem(lang: string, listingId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  const back = `/${lang}/items/${listingId}`;
  if (!(await getCurrentUser())) redirect(`/${lang}/sign-in?next=${encodeURIComponent(back)}`);
  const message = String(formData.get("message") ?? "").trim();
  const values = { message };
  if (message.length > 500) return { errors: { message: t.item.errors.tooLong }, values };
  if (formData.get("rules") !== "on") return { errors: { rules: t.item.errors.rules }, values };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("express_interest", { p_listing_id: listingId, p_message: message || null });
  if (error) return { message: memberError(t, error.message), values };
  redirect(`${back}?sent=1`);
}
