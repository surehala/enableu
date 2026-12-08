import "server-only";
import { cookies } from "next/headers";
import type { OtpTarget } from "./otp-target";

// Where the code was sent is kept in a short-lived, httpOnly cookie instead of
// the URL, so phone numbers and emails never appear in history or logs.
const OTP_COOKIE = "enableu_otp";
const MAX_AGE_SECONDS = 10 * 60;

export async function savePending(value: OtpTarget) {
  (await cookies()).set(OTP_COOKIE, JSON.stringify(value), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function readPending(): Promise<OtpTarget | null> {
  const raw = (await cookies()).get(OTP_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as OtpTarget;
    if ((parsed.kind === "phone" || parsed.kind === "email") && typeof parsed.target === "string") return parsed;
  } catch {
    // fall through
  }
  return null;
}

export async function clearPending() {
  (await cookies()).delete(OTP_COOKIE);
}
