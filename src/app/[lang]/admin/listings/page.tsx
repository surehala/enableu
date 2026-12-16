import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Banner, Card, Pathway, btn, btnDanger, btnOutline, hoursSince, input, label } from "@/components/admin/ui";
import { recordInspection, reviewListing } from "../actions";

export const metadata = { title: "Review queue" };

type Row = {
  id: string; submitted_at: string | null; assisted_contact_id: string | null; cost_amount: number; cost_note: string | null;
  locality: { name_en: string } | null;
  item: {
    id: string; title: string; description: string | null; condition: string; defects: string | null;
    category: { name_en: string; policy: { pathway: string } | null } | null;
    inspections: { outcome: string; kind: string; created_at: string }[];
    media: { private_path: string; sort_order: number }[];
  } | null;
};

export default function ReviewQueue({ searchParams }: PageProps<"/[lang]/admin/listings">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Review queue</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">
        Oldest first. You are checking the listing information only, not giving a clinical opinion.
        Review-required items need a recorded inspection before a handover can be confirmed.
      </p>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  const { data } = await db.from("listings")
    .select("id, submitted_at, assisted_contact_id, cost_amount, cost_note, locality:localities(name_en), item:items(id, title, description, condition, defects, category:categories(name_en, policy:category_policies(pathway)), inspections(outcome, kind, created_at), media:item_media(private_path, sort_order))")
    .eq("status", "submitted").order("submitted_at", { ascending: true }).returns<Row[]>();
  const rows = data ?? [];
  // Photos are private until approval; staff read them through short-lived links.
  const paths = rows.flatMap((r) => (r.item?.media ?? []).map((m) => m.private_path));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await db.storage.from("item-photos").createSignedUrls(paths, 600);
    for (const x of signed ?? []) if (x.path && x.signedUrl) urls.set(x.path, x.signedUrl);
  }
  return (
    <div className="mt-6">
      <Banner searchParams={sp} />
      {rows.length === 0 && <Card><p>Nothing is waiting for review.</p></Card>}
      <ul className="grid gap-4">
        {rows.map((r) => {
          // A category without a policy is treated as review-required, as in the database.
          const pathway = r.item?.category?.policy?.pathway ?? "REVIEW_REQUIRED";
          const age = hoursSince(r.submitted_at);
          const passed = r.item?.inspections.some((i) => i.outcome === "pass");
          return (
            <li key={r.id}>
              <Card>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold">{r.item?.title}</h2>
                  <Pathway value={pathway} />
                  {r.assisted_contact_id && <span className="rounded-full bg-line-soft px-2 py-0.5 text-sm font-semibold">Held record</span>}
                </div>
                <p className={`mt-1 text-sm ${age >= 72 ? "font-semibold text-danger" : age >= 48 ? "font-semibold text-amber" : "text-ink-soft"}`}>
                  Waiting {age} hours{age >= 72 ? ", past the 72-hour promise" : ""} · {r.item?.category?.name_en} · {r.locality?.name_en} · condition: {r.item?.condition.replace("_", " ")}
                </p>
                {(r.item?.media.length ?? 0) > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2" aria-label="Photos">
                    {[...(r.item?.media ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((m, i) => urls.get(m.private_path) && (
                      <li key={m.private_path}>
                        <a href={urls.get(m.private_path)} target="_blank" rel="noopener" className="block">
                          {/* eslint-disable-next-line @next/next/no-img-element -- signed private photo */}
                          <img src={urls.get(m.private_path)} alt={`Photo ${i + 1} (opens full size)`} className="size-28 rounded-xl object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-2 text-sm font-semibold text-amber">No photos</p>}
                <p className="mt-2 text-sm">
                  <strong>Costs:</strong> {r.cost_amount > 0 ? `₹${r.cost_amount} for ${r.cost_note ?? "travel or courier"}` : "none (free)"}
                  {r.cost_amount > 0 && " · check the reason is travel or courier, not the item itself"}
                </p>
                {r.item?.description && <p className="mt-2">{r.item.description}</p>}
                {r.item?.defects && <p className="mt-1"><strong>Known defects:</strong> {r.item.defects}</p>}

                {pathway === "REVIEW_REQUIRED" && (
                  <details className="mt-3 rounded-card border border-line-soft bg-surface p-3">
                    <summary className="min-h-11 cursor-pointer font-semibold">
                      Inspection: {passed ? "passed" : "not yet recorded"}
                    </summary>
                    <form action={recordInspection} className="mt-3 grid gap-3 sm:grid-cols-3">
                      <input type="hidden" name="item_id" value={r.item?.id} />
                      <div><label className={label} htmlFor={`k-${r.id}`}>Kind</label>
                        <select id={`k-${r.id}`} name="kind" className={input}>
                          <option value="item_review">Coordinator item check</option>
                          <option value="professional_assessment">Professional assessment</option>
                        </select></div>
                      <div><label className={label} htmlFor={`o-${r.id}`}>Outcome</label>
                        <select id={`o-${r.id}`} name="outcome" className={input}>
                          <option value="pass">Pass</option><option value="fail">Fail</option><option value="refer">Refer</option>
                        </select></div>
                      <div><label className={label} htmlFor={`n-${r.id}`}>Notes</label>
                        <input id={`n-${r.id}`} name="notes" className={input} /></div>
                      <div><button className={btnOutline}>Record inspection</button></div>
                    </form>
                  </details>
                )}

                <form action={reviewListing} className="mt-4 grid gap-3">
                  <input type="hidden" name="listing_id" value={r.id} />
                  <div>
                    <label className={label} htmlFor={`note-${r.id}`}>Reason (needed to return or refer; the giver sees it)</label>
                    <input id={`note-${r.id}`} name="note" className={input} maxLength={300} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {pathway !== "REFERRAL_ONLY" && <button name="decision" value="approve" className={btn}>Approve and publish</button>}
                    <button name="decision" value="reject" className={btnDanger}>Return with reason</button>
                    <button name="decision" value="refer" className={btnOutline}>Refer elsewhere</button>
                  </div>
                  {pathway === "REFERRAL_ONLY" && (
                    <p className="text-sm text-ink-soft">Referral-only items can&apos;t be listed. Refer the giver to a partner clinic or organisation.</p>
                  )}
                </form>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
