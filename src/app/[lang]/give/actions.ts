"use server";

import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { AGE_BANDS, CONDITIONS, PHOTO_BUCKET } from "@/lib/listings";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, stripJpegMetadata } from "@/lib/photos";
import { memberError } from "@/lib/member-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/forms";

const PLACES = ["donor_home", "public_place", "partner_centre"] as const;

export async function giveItem(lang: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getMessages(lang);
  const e = t.give.errors;
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/give`)}`);

  const s = (k: string) => String(formData.get(k) ?? "").trim();
  const many = (k: string) => formData.getAll(k).map(String);
  const values = {
    category: s("category"), title: s("title"), condition: s("condition"), description: s("description"),
    defects: s("defects"), accessories: s("accessories"), brand: s("brand"), years: s("years"),
    ages: many("ages").join(","), locality: s("locality"), places: many("places").join(","),
    cost: s("cost") || "0", costNote: s("costNote"),
    ownership: formData.get("ownership") === "on" ? "on" : "", rules: formData.get("rules") === "on" ? "on" : "",
  };
  const errors: Record<string, string> = {};
  const categoryId = Number(values.category);
  if (!Number.isInteger(categoryId) || categoryId <= 0) errors.category = e.category;
  if (values.title.length < 3 || values.title.length > 90) errors.title = e.title;
  if (!CONDITIONS.includes(values.condition as never)) errors.condition = e.condition;
  if (values.description.length > 2000) errors.description = e.tooLong;
  if (values.defects.length > 1000) errors.defects = e.tooLong;
  if (values.accessories.length > 500) errors.accessories = e.tooLong;
  if (values.brand.length > 120) errors.brand = e.tooLong;
  const years = values.years === "" ? null : Number(values.years);
  if (years !== null && (!Number.isFinite(years) || years < 0 || years > 60)) errors.years = e.years;
  const ages = values.ages.split(",").filter((a) => AGE_BANDS.includes(a as never));
  const localityId = Number(values.locality);
  if (!Number.isInteger(localityId) || localityId <= 0) errors.locality = e.locality;
  const places = values.places.split(",").filter((p) => PLACES.includes(p as never));
  if (!places.length) errors.places = e.places;
  const cost = Number(values.cost);
  if (!Number.isInteger(cost) || cost < 0 || cost > 500) errors.cost = e.cost;
  if (values.costNote.length > 200) errors.costNote = e.tooLong;
  if (cost > 0 && !values.costNote) errors.costNote = e.costNote;

  const files = formData.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  const photos: Uint8Array[] = [];
  if (!files.length) errors.photos = e.photosNone;
  else if (files.length > MAX_PHOTOS) errors.photos = e.photosMany;
  else {
    for (const f of files) {
      if (f.size > MAX_PHOTO_BYTES) { errors.photos = e.photoBig; break; }
      const clean = stripJpegMetadata(new Uint8Array(await f.arrayBuffer()));
      if (!clean) { errors.photos = e.photoType; break; }
      photos.push(clean);
    }
  }
  if (!values.ownership) errors.ownership = e.ownership;
  if (!values.rules) errors.rules = e.rules;
  if (Object.keys(errors).length) return { errors, values };

  const supabase = await createSupabaseServerClient();
  const { data: policy } = await supabase.from("category_policies").select("pathway").eq("category_id", categoryId).maybeSingle();
  if (policy?.pathway === "REFERRAL_ONLY") return { errors: { category: e.referral }, values };

  const { data: item, error: itemError } = await supabase
    .from("items")
    .insert({
      owner_id: user.id, category_id: categoryId, title: values.title, condition: values.condition,
      description: values.description || null, defects: values.defects || null, accessories: values.accessories || null,
      brand_model: values.brand || null, approx_age_years: years, suits_age_bands: ages,
      ownership_declared_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (itemError || !item) return { message: memberError(t, itemError?.message), values };

  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .insert({ item_id: item.id, owner_id: user.id, locality_id: localityId, preferred_places: places, cost_amount: cost, cost_note: cost > 0 ? values.costNote : null })
    .select("id")
    .single();
  if (listingError || !listing) return { message: memberError(t, listingError?.message), values };

  for (const [i, bytes] of photos.entries()) {
    const path = `${user.id}/${item.id}/${i + 1}.jpg`;
    const { error: upError } = await supabase.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: "image/jpeg", upsert: true });
    if (upError) return { message: e.uploadFailed, values };
    const { error: mediaError } = await supabase.from("item_media").insert({ item_id: item.id, uploaded_by: user.id, private_path: path, sort_order: i });
    if (mediaError) return { message: e.uploadFailed, values };
  }

  const { error: submitError } = await supabase.rpc("submit_listing", { p_listing_id: listing.id });
  // A saved draft is not lost: My activity offers "Send for review" again.
  if (submitError) redirect(`/${lang}/activity?draft=${encodeURIComponent(submitError.message.split(":")[0])}`);
  redirect(`/${lang}/activity?listed=1`);
}
