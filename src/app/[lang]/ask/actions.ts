"use server";

import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { AGE_BANDS } from "@/lib/listings";
import { memberError } from "@/lib/member-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/forms";

const FOR = ["self", "child", "parent", "other_family", "someone_else"] as const;
const URGENCY = ["when_possible", "within_a_month", "urgent"] as const;
const TERM = ["short", "long", "not_sure"] as const;

export async function askForItem(lang: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  const e = t.ask.errors;
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/ask`)}`);
  const s = (k: string) => String(formData.get(k) ?? "").trim();
  const values = {
    category: s("category"), title: s("title"), details: s("details"), forWhom: s("forWhom"), age: s("age"),
    locality: s("locality"), urgency: s("urgency") || "when_possible", term: s("term"),
    costs: formData.get("costs") === "on" ? "on" : "", rules: formData.get("rules") === "on" ? "on" : "",
  };
  const errors: Record<string, string> = {};
  const categoryId = Number(values.category);
  if (!Number.isInteger(categoryId) || categoryId <= 0) errors.category = e.category;
  if (values.title.length < 3 || values.title.length > 90) errors.title = e.title;
  if (values.details.length > 1000) errors.details = e.tooLong;
  if (!FOR.includes(values.forWhom as never)) errors.forWhom = e.forWhom;
  if (values.age && !AGE_BANDS.includes(values.age as never)) errors.age = e.age;
  const localityId = Number(values.locality);
  if (!Number.isInteger(localityId) || localityId <= 0) errors.locality = e.locality;
  if (!URGENCY.includes(values.urgency as never)) errors.urgency = e.urgency;
  if (values.term && !TERM.includes(values.term as never)) errors.term = e.term;
  if (!values.rules) errors.rules = e.rules;
  if (Object.keys(errors).length) return { errors, values };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("need_requests").insert({
    requester_id: user.id, category_id: categoryId, title: values.title, details: values.details || null,
    requested_for: values.forWhom, age_band: values.age || null, locality_id: localityId, urgency: values.urgency,
    requirements: { term: values.term || "not_sure", can_cover_costs: values.costs === "on" },
  });
  if (error) return { message: memberError(t, error.message), values };
  redirect(`/${lang}/activity?asked=1`);
}
