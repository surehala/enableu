import "server-only";
import { getPublicFlag } from "@/lib/public-data";

/**
 * SMS sign-in needs DLT registration in India, so it stays behind the
 * sms_otp flag. Local development uses Supabase test numbers instead.
 */
export async function phoneSignInEnabled(): Promise<boolean> {
  if (process.env.NEXT_PUBLIC_APP_ENV === "development") return true;
  return getPublicFlag("sms_otp");
}
