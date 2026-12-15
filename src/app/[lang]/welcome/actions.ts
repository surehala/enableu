"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getMessages } from "@/i18n/dictionaries";
import { isLocale } from "@/i18n/config";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/forms";

const ROLES = ["giver", "seeker", "caregiver", "volunteer", "professional"] as const;

export async function completeProfile(lang: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/sign-in?expired=1`);

  const values = {
    name: String(formData.get("name") ?? "").trim(),
    locality: String(formData.get("locality") ?? ""),
    language: String(formData.get("language") ?? lang),
    updates: formData.get("updates") === "on" ? "on" : "",
    terms: formData.get("terms") === "on" ? "on" : "",
    risk: formData.get("risk") === "on" ? "on" : "",
    roles: formData.getAll("roles").map(String).join(","),
  };
  const errors: Record<string, string> = {};
  if (!z.string().min(1).max(60).safeParse(values.name).success) errors.name = t.welcome.errors.name;
  const localityId = Number(values.locality);
  if (!Number.isInteger(localityId) || localityId <= 0) errors.locality = t.welcome.errors.locality;
  if (!values.risk) errors.risk = t.welcome.errors.risk;
  if (!values.terms) errors.terms = t.welcome.errors.terms;
  if (Object.keys(errors).length) return { errors, values };

  const supabase = await createSupabaseServerClient();
  const { data: policyVersion } = await supabase.from("app_settings").select("value").eq("key", "policy_version").maybeSingle();
  const roles = values.roles.split(",").filter((r): r is (typeof ROLES)[number] => (ROLES as readonly string[]).includes(r));

  const { error } = await supabase.rpc("complete_profile", {
    p_display_name: values.name,
    p_language: isLocale(values.language) ? values.language : "en",
    p_locality_id: localityId,
    p_participation: roles,
    p_policy_version: String(policyVersion?.value ?? "unknown"),
    p_community_updates: values.updates === "on",
  });
  if (error) return { message: t.welcome.errors.save_failed, values };

  const chosen = isLocale(values.language) ? values.language : lang;
  const next = safeNext(formData.get("next"), chosen);
  // If they picked a different language, continue in it.
  redirect(next.replace(/^\/(en|kn|hi)(?=\/|$)/, `/${chosen}`));
}
