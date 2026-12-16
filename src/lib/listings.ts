import "server-only";
import { createSupabasePublicClient } from "./supabase/public";
import { createSupabaseServerClient } from "./supabase/server";

// Public listing data, read through the public_listing_cards view (never the
// owner's identity). Photos live in a private bucket and are shown through
// short-lived signed links once a listing is approved.

export const PHOTO_BUCKET = "item-photos";
const SIGNED_URL_SECONDS = 60 * 60;

export type Lang = "en" | "kn" | "hi";
export type Condition = "like_new" | "good" | "fair" | "needs_repair";
export type AgeBand = "0_5" | "6_12" | "13_17" | "18_59" | "60_plus";
export type Pathway = "DIRECT" | "REVIEW_REQUIRED" | "REFERRAL_ONLY";

export const CONDITIONS: Condition[] = ["like_new", "good", "fair", "needs_repair"];
export const AGE_BANDS: AgeBand[] = ["0_5", "6_12", "13_17", "18_59", "60_plus"];

export type Card = {
  listing_id: string;
  status: "available" | "reserved";
  published_at: string | null;
  title: string;
  description: string | null;
  brand_model: string | null;
  condition: Condition;
  approx_age_years: number | null;
  defects: string | null;
  accessories: string | null;
  suits_age_bands: AgeBand[];
  category_id: number;
  category_slug: string;
  category_name_en: string;
  category_name_kn: string | null;
  category_name_hi: string | null;
  pathway: Pathway;
  locality_slug: string;
  locality_name_en: string;
  locality_name_kn: string | null;
  locality_name_hi: string | null;
  photos: { path: string; alt: string | null }[];
  reviewed: boolean;
  cost_amount: number;
  cost_note: string | null;
};

export type CardWithPhoto = Card & { photoUrls: string[] };

export type Category = {
  id: number;
  slug: string;
  name_en: string;
  name_kn: string | null;
  name_hi: string | null;
  sort_order: number;
  pathway: Pathway;
};
export type Locality = { id: number; slug: string; name_en: string; name_kn: string | null; name_hi: string | null };

/** The name in the page's language, falling back to English. */
export function localName(
  row: { name_en: string; name_kn?: string | null; name_hi?: string | null } | Record<string, unknown>,
  lang: string,
  prefix = "",
): string {
  const r = row as Record<string, string | null | undefined>;
  return (lang !== "en" && r[`${prefix}name_${lang}`]) || (r[`${prefix}name_en`] as string) || "";
}

export type Filters = {
  q?: string;
  cat?: string;
  area?: string;
  cond?: Condition;
  age?: AgeBand;
  free?: boolean;
};

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : undefined);
  const cond = one("cond");
  const age = one("age");
  return {
    q: one("q")?.slice(0, 60) || undefined,
    cat: one("cat") && /^[a-z0-9-]{1,40}$/.test(one("cat")!) ? one("cat") : undefined,
    area: one("area") && /^[a-z0-9-]{1,40}$/.test(one("area")!) ? one("area") : undefined,
    cond: CONDITIONS.includes(cond as Condition) ? (cond as Condition) : undefined,
    age: AGE_BANDS.includes(age as AgeBand) ? (age as AgeBand) : undefined,
    free: one("free") === "1",
  };
}

export async function getReferenceData(): Promise<{ categories: Category[]; localities: Locality[] }> {
  const client = createSupabasePublicClient();
  if (!client) return { categories: [], localities: [] };
  const [cats, pols, locs] = await Promise.all([
    client.from("categories").select("id, slug, name_en, name_kn, name_hi, sort_order").eq("active", true).order("sort_order"),
    client.from("category_policies").select("category_id, pathway"),
    client.from("localities").select("id, slug, name_en, name_kn, name_hi").eq("active", true).order("name_en"),
  ]);
  const pathways = new Map((pols.data ?? []).map((p) => [p.category_id as number, p.pathway as Pathway]));
  return {
    categories: (cats.data ?? []).map((c) => ({ ...c, pathway: pathways.get(c.id) ?? "REVIEW_REQUIRED" })) as Category[],
    localities: (locs.data ?? []) as Locality[],
  };
}

const CARD_COLUMNS =
  "listing_id, status, published_at, title, description, brand_model, condition, approx_age_years, defects, accessories, suits_age_bands, category_id, category_slug, category_name_en, category_name_kn, category_name_hi, pathway, locality_slug, locality_name_en, locality_name_kn, locality_name_hi, photos, reviewed, cost_amount, cost_note";

export async function searchCards(f: Filters): Promise<CardWithPhoto[] | null> {
  const client = createSupabasePublicClient();
  if (!client) return null;
  let query = client.from("public_listing_cards").select(CARD_COLUMNS).order("published_at", { ascending: false }).limit(60);
  if (f.cat) query = query.eq("category_slug", f.cat);
  if (f.area) query = query.eq("locality_slug", f.area);
  if (f.cond) query = query.eq("condition", f.cond);
  if (f.age) query = query.contains("suits_age_bands", [f.age]);
  if (f.free) query = query.eq("cost_amount", 0);
  if (f.q) {
    // Escape PostgREST pattern characters so a search can't change the filter.
    const term = f.q.replace(/[%_,()*\\]/g, " ").trim();
    if (term) query = query.or(`title.ilike.*${term}*,description.ilike.*${term}*,category_name_en.ilike.*${term}*`);
  }
  const { data, error } = await query;
  if (error) return null;
  return withPhotoUrls((data ?? []) as Card[], 1);
}

/** Counts of live listings per category slug, for the browse tiles. */
export async function countByCategory(): Promise<Record<string, number>> {
  const client = createSupabasePublicClient();
  if (!client) return {};
  const { data } = await client.from("public_listing_cards").select("category_slug").limit(1000);
  const counts: Record<string, number> = {};
  for (const r of data ?? []) counts[r.category_slug as string] = (counts[r.category_slug as string] ?? 0) + 1;
  return counts;
}

export async function getCard(listingId: string): Promise<CardWithPhoto | null> {
  if (!/^[0-9a-f-]{36}$/i.test(listingId)) return null;
  const client = createSupabasePublicClient();
  if (!client) return null;
  const { data } = await client.from("public_listing_cards").select(CARD_COLUMNS).eq("listing_id", listingId).maybeSingle();
  if (!data) return null;
  const [card] = await withPhotoUrls([data as Card], 5);
  return card;
}

async function withPhotoUrls(cards: Card[], perCard: number): Promise<CardWithPhoto[]> {
  const paths = cards.flatMap((c) => c.photos.slice(0, perCard).map((p) => p.path));
  const urls = new Map<string, string>();
  if (paths.length) {
    const client = createSupabasePublicClient();
    const { data } = (await client?.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS)) ?? {};
    for (const s of data ?? []) if (s.signedUrl && s.path) urls.set(s.path, s.signedUrl);
  }
  return cards.map((c) => ({
    ...c,
    photoUrls: c.photos.slice(0, perCard).map((p) => urls.get(p.path)).filter((u): u is string => Boolean(u)),
  }));
}

/** Signed links for a member's own (not yet public) photos, read with their session. */
export async function signOwnPhotos(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  for (const s of data ?? []) if (s.signedUrl && s.path) out.set(s.path, s.signedUrl);
  return out;
}
