"use server";

import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasProfile } from "@/lib/auth";
import { emailSchema, normaliseIndianMobile, type OtpTarget } from "@/lib/otp-target";
import { clearPending, readPending, savePending } from "@/lib/otp-cookie";
import { safeNext } from "@/lib/safe-next";
import { phoneSignInEnabled } from "./phone-enabled";
import { testPasswordSignInEnabled } from "./test-accounts";
import type { FormState } from "@/components/forms";

function isRateLimited(error: { status?: number; code?: string } | null) {
  return error?.status === 429 || error?.code === "over_sms_send_rate_limit" || error?.code === "over_email_send_rate_limit";
}

async function sendOtp(target: OtpTarget) {
  const supabase = await createSupabaseServerClient();
  return target.kind === "phone"
    ? supabase.auth.signInWithOtp({ phone: target.target, options: { channel: "sms" } })
    : supabase.auth.signInWithOtp({ email: target.target, options: { shouldCreateUser: true } });
}

export async function sendCode(lang: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  const method = formData.get("method") === "phone" ? "phone" : "email";
  const values = {
    method,
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  const next = safeNext(formData.get("next"), lang);

  let target: OtpTarget;
  if (method === "phone") {
    if (!(await phoneSignInEnabled())) return { message: t.auth.phoneUnavailable, values };
    const phone = normaliseIndianMobile(values.phone);
    if (!phone) return { errors: { phone: t.auth.errors.invalid_phone }, values };
    target = { kind: "phone", target: phone, next };
  } else {
    const email = emailSchema.safeParse(values.email.trim().toLowerCase());
    if (!email.success) return { errors: { email: t.auth.errors.invalid_email }, values };
    target = { kind: "email", target: email.data, next };
  }

  const { error } = await sendOtp(target);
  if (error) {
    return { message: isRateLimited(error) ? t.auth.errors.rate_limited : t.auth.errors.send_failed, values };
  }
  await savePending(target);
  redirect(`/${lang}/sign-in/verify`);
}

export async function resendCode(lang: string, _prev: FormState): Promise<FormState> {
  const t = await getMessages(lang);
  const pending = await readPending();
  if (!pending) redirect(`/${lang}/sign-in?expired=1`);
  const { error } = await sendOtp(pending);
  if (error) return { message: isRateLimited(error) ? t.auth.errors.rate_limited : t.auth.errors.send_failed };
  await savePending(pending);
  return { message: undefined, values: { resent: "1" } };
}

export async function verifyCode(lang: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  const pending = await readPending();
  if (!pending) redirect(`/${lang}/sign-in?expired=1`);

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { errors: { code: t.auth.errors.invalid_code } };

  const supabase = await createSupabaseServerClient();
  const { data, error } =
    pending.kind === "phone"
      ? await supabase.auth.verifyOtp({ phone: pending.target, token: code, type: "sms" })
      : await supabase.auth.verifyOtp({ email: pending.target, token: code, type: "email" });

  if (error || !data.user) {
    if (isRateLimited(error)) return { message: t.auth.errors.rate_limited };
    return { errors: { code: t.auth.errors.wrong_code } };
  }

  await clearPending();
  const profile = await hasProfile(data.user.id);
  redirect(profile ? pending.next : `/${lang}/welcome?next=${encodeURIComponent(pending.next)}`);
}

export async function signInWithTestPassword(lang: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  if (!testPasswordSignInEnabled()) return { message: t.auth.errors.send_failed };
  const values = { email: String(formData.get("email") ?? "").trim().toLowerCase() };
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"), lang);
  const errors: Record<string, string> = {};
  if (!emailSchema.safeParse(values.email).success) errors.email = t.auth.errors.invalid_email;
  if (!password) errors.password = t.auth.errors.password_missing;
  if (Object.keys(errors).length) return { errors, values };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: values.email, password });
  if (error || !data.user) {
    // Same message for an unknown email and a wrong password, so accounts can't be guessed.
    return { message: isRateLimited(error) ? t.auth.errors.rate_limited : t.auth.errors.wrong_password, values };
  }
  const profile = await hasProfile(data.user.id);
  redirect(profile ? next : `/${lang}/welcome?next=${encodeURIComponent(next)}`);
}

export async function signOut(lang: string) {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(`/${lang}`);
}
