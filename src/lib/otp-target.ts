import { z } from "zod";

/** Indian mobile numbers: 10 digits starting 6-9, optional +91 / 0 prefix and spaces. */
export function normaliseIndianMobile(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "").replace(/^\+?91(?=\d{10}$)/, "").replace(/^0(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

export const emailSchema = z.email().max(254);

export type OtpTarget = { kind: "phone" | "email"; target: string; next: string };

/** Show enough to recognise the destination without displaying it in full. */
export function maskTarget({ kind, target }: Pick<OtpTarget, "kind" | "target">): string {
  if (kind === "phone") return `+91 ••••• ${target.slice(-5)}`;
  const [name, domain] = target.split("@");
  return `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}
