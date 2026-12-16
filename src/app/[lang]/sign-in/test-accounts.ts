import "server-only";

/**
 * Email + password sign-in for a handful of test accounts during the closed
 * test. Accounts are created by hand in the Supabase dashboard; nobody can
 * sign up with a password. Off unless TEST_PASSWORD_SIGNIN=true, and never
 * available in a production build.
 */
export function testPasswordSignInEnabled(): boolean {
  return process.env.TEST_PASSWORD_SIGNIN === "true" && process.env.NEXT_PUBLIC_APP_ENV !== "production";
}
