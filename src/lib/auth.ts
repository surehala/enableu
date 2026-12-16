import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/env";

export type CurrentUser = {
  id: string;
  phone: string | null;
  email: string | null;
};

/**
 * The signed-in member, read from the verified session claims.
 * getClaims() checks the JWT signature, so this is safe to trust on the server.
 * Returns null when signed out or when Supabase is not configured.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    id: claims.sub,
    phone: typeof claims.phone === "string" && claims.phone ? claims.phone : null,
    email: typeof claims.email === "string" && claims.email ? claims.email : null,
  };
}

/** `next` is the page to come back to after signing in (one of our own paths). */
export async function requireUser(lang: string, next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/${lang}/sign-in?next=${encodeURIComponent(next)}` : `/${lang}/sign-in`);
  return user;
}

export async function hasProfile(userId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("profiles").select("id").eq("id", userId).maybeSingle();
  return Boolean(data);
}

/** Signed in AND has completed the welcome step. */
export async function requireMember(lang: string, next?: string): Promise<CurrentUser> {
  const user = await requireUser(lang, next);
  if (!(await hasProfile(user.id))) redirect(next ? `/${lang}/welcome?next=${encodeURIComponent(next)}` : `/${lang}/welcome`);
  return user;
}

/** Staff check happens in the database (is_staff), not from client state. */
export async function isStaff(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("is_staff");
  return data === true;
}

export async function requireStaff(): Promise<CurrentUser> {
  const user = await requireUser("en");
  if (!(await isStaff())) redirect("/en/admin/no-access");
  return user;
}
