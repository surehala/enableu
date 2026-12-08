import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createSupabasePublicClient } from "./supabase/public";

// Public, non-personal data shared by every visitor. Cached briefly so the
// home page stays fast and the database sees one query per few minutes.
// Admin actions that change these call revalidateTag() with the same tag.

export type PublicImpact = { community_members: number; items_shared: number; people_helped: number };

export async function getPublicImpact(): Promise<PublicImpact | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("impact");
  const client = createSupabasePublicClient();
  if (!client) return null;
  const { data, error } = await client.rpc("get_public_impact").single<PublicImpact>();
  return error ? null : data;
}

export async function getPublicFlag(key: string): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  cacheTag("flags");
  const client = createSupabasePublicClient();
  if (!client) return false;
  const { data } = await client.rpc("flag_enabled", { p_key: key });
  return data === true;
}
