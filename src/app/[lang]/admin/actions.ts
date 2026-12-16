"use server";

import { updateTag } from "next/cache";
import { field, staffAction } from "@/lib/admin";
import { normaliseIndianMobile } from "@/lib/otp-target";

const opt = (v: string) => (v === "" ? null : v);

export async function reviewListing(form: FormData) {
  const id = field(form, "listing_id");
  const decision = field(form, "decision");
  const note = field(form, "note");
  await staffAction("/en/admin/listings", (db) =>
    db.rpc("review_listing", { p_listing_id: id, p_decision: decision, p_note: opt(note) }),
    decision === "approve" ? "Listing approved and now visible." : decision === "refer" ? "Referral recorded." : "Listing returned with your reason.");
}

export async function recordInspection(form: FormData) {
  await staffAction("/en/admin/listings", (db) =>
    db.rpc("record_inspection", {
      p_item_id: field(form, "item_id"), p_kind: field(form, "kind"),
      p_outcome: field(form, "outcome"), p_notes: opt(field(form, "notes")),
    }), "Inspection recorded.");
}

export async function setPathway(form: FormData) {
  await staffAction("/en/admin/categories", (db) =>
    db.from("category_policies").upsert({
      category_id: Number(field(form, "category_id")),
      pathway: field(form, "pathway"),
      signed_off_by: opt(field(form, "signed_off_by")),
    }).select().single(), "Safety pathway saved.");
}

export async function setFlag(form: FormData) {
  await staffAction("/en/admin/categories", async (db) => {
    const res = await db.from("feature_flags").update({ enabled: field(form, "enabled") === "true" })
      .eq("key", field(form, "key")).select().single();
    if (!res.error) updateTag("flags");
    return res;
  }, "Switch updated.");
}

export async function createContact(form: FormData) {
  const raw = field(form, "phone");
  const phone = raw ? normaliseIndianMobile(raw) : null;
  if (raw && !phone) {
    await staffAction("/en/admin/people", async () => ({ error: { message: "invalid_input: phone must be a 10-digit Indian mobile number" } }), "");
  }
  await staffAction("/en/admin/people", (db) =>
    db.rpc("create_assisted_contact", {
      p_display_name: field(form, "name"), p_phone_e164: phone, p_alt_contact_note: opt(field(form, "alt")),
      p_locality_id: Number(field(form, "locality")), p_language: field(form, "language") || "en",
      p_consent_method: field(form, "consent_method"), p_consent_confirmed: form.get("consent") === "on",
      p_is_test: form.get("is_test") === "on",
    }), "Person added with their consent recorded.");
}

export async function withdrawContact(form: FormData) {
  if (form.get("confirm") !== "on") {
    await staffAction("/en/admin/people", async () => ({ error: { message: "invalid_input: tick the box to confirm" } }), "");
  }
  await staffAction("/en/admin/people", (db) => db.rpc("withdraw_assisted_contact", { p_contact_id: field(form, "contact_id") }),
    "Consent withdrawn. Their open listings and requests were stopped.");
}

export async function createHeldListing(form: FormData) {
  await staffAction("/en/admin/people", (db) =>
    db.rpc("create_assisted_listing", {
      p_contact_id: field(form, "contact_id"), p_category_id: Number(field(form, "category")),
      p_title: field(form, "title"), p_description: opt(field(form, "description")),
      p_condition: field(form, "condition"), p_defects: opt(field(form, "defects")),
      p_suits_age_bands: form.getAll("age").map(String), p_ownership_confirmed: form.get("ownership") === "on",
    }), "Item added. It is now in the review queue.");
}

export async function createHeldRequest(form: FormData) {
  await staffAction("/en/admin/people", (db) =>
    db.rpc("create_assisted_request", {
      p_contact_id: field(form, "contact_id"), p_category_id: Number(field(form, "category")),
      p_title: field(form, "title"), p_details: opt(field(form, "details")),
      p_requested_for: field(form, "requested_for") || "self", p_age_band: opt(field(form, "age")),
      p_urgency: field(form, "urgency") || "when_possible",
    }), "Request added. Matching suggestions will appear under Requests.");
}

export async function planHandover(form: FormData) {
  await staffAction("/en/admin/requests", (db) =>
    db.rpc("plan_coordinated_handover", {
      p_listing_id: field(form, "listing_id"), p_request_id: field(form, "request_id"),
      p_place: field(form, "place"), p_date: field(form, "date"),
    }), "Handover planned. The item is reserved.");
}

export async function confirmHandover(form: FormData) {
  await staffAction("/en/admin/requests", async (db) => {
    const res = await db.rpc("confirm_coordinated_handover", {
      p_handover_id: field(form, "handover_id"), p_side: field(form, "side"),
      p_method: field(form, "method"), p_checklist_done: form.get("checklist") === "on",
    });
    if (!res.error && res.data === "completed") updateTag("impact");
    return res;
  }, "Confirmation recorded.");
}

export async function cancelHandover(form: FormData) {
  await staffAction("/en/admin/requests", (db) =>
    db.rpc("cancel_coordinated_handover", { p_handover_id: field(form, "handover_id"), p_reason: field(form, "reason") }),
    "Handover cancelled. The item is available again.");
}

export async function logTime(form: FormData) {
  await staffAction("/en/admin/time", async (db) => {
    const { data } = await db.auth.getClaims();
    return db.from("admin_time_logs").insert({
      staff_id: data?.claims?.sub, minutes: Number(field(form, "minutes")),
      context_type: field(form, "context"), note: opt(field(form, "note")),
    });
  }, "Time logged.");
}

export async function resolveReport(form: FormData) {
  const action = field(form, "action");
  await staffAction("/en/admin/reports", (db) =>
    db.rpc("resolve_report", { p_report_id: field(form, "report_id"), p_action: action, p_note: field(form, "note") }),
    action === "restore" ? "Report closed. The listing or handover is back as it was." : action === "remove" ? "Report upheld. The listing is hidden." : "Report closed.");
}
