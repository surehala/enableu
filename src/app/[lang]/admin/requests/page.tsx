import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Banner, Card, Pathway, btn, btnDanger, btnOutline, input, label } from "@/components/admin/ui";
import { cancelHandover, confirmHandover, planHandover } from "../actions";

export const metadata = { title: "Requests and handovers" };

type Req = {
  id: string; title: string; details: string | null; status: string; urgency: string; age_band: string | null;
  requested_for: string; created_at: string; assisted_contact_id: string | null;
  locality: { name_en: string } | null; category: { name_en: string; policy: { pathway: string } | null } | null;
  matches: { score: number; reasons: { distance: string; age_band_fits: boolean }; status: string;
    listing: { id: string; status: string; assisted_contact_id: string | null; locality: { name_en: string } | null; item: { title: string; condition: string } | null } | null }[];
};
type Handover = {
  id: string; status: string; handover_place: string | null; handover_planned_for: string | null;
  donor_confirmed_at: string | null; donor_confirmation: string | null;
  recipient_confirmed_at: string | null; recipient_confirmation: string | null;
  listing: { item: { title: string } | null } | null; request: { title: string } | null;
};

const PLACES = { partner_centre: "Partner centre", public_place: "Public place", donor_home: "Giver's home", other: "Other" } as Record<string, string>;
const DISTANCE = { same_locality: "same area", same_zone: "same part of the city", bengaluru: "elsewhere in Bengaluru" } as Record<string, string>;

export default function Requests({ searchParams }: PageProps<"/[lang]/admin/requests">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Requests and handovers</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">
        Requests stay private. Suggestions are by category, area and age range. You can plan handovers here when at
        least one side is a held record; members arrange their own in the app.
      </p>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  const [{ data: reqs }, { data: handovers }, { data: flag }] = await Promise.all([
    db.from("need_requests")
      .select("id, title, details, status, urgency, age_band, requested_for, created_at, assisted_contact_id, locality:localities(name_en), category:categories(name_en, policy:category_policies(pathway)), matches(score, reasons, status, listing:listings(id, status, assisted_contact_id, locality:localities(name_en), item:items(title, condition)))")
      .in("status", ["open", "matched"]).order("created_at").returns<Req[]>(),
    db.from("coordinated_handovers")
      .select("id, status, handover_place, handover_planned_for, donor_confirmed_at, donor_confirmation, recipient_confirmed_at, recipient_confirmation, listing:listings(item:items(title)), request:need_requests(title)")
      .eq("status", "planned").order("handover_planned_for").returns<Handover[]>(),
    db.rpc("flag_enabled", { p_key: "review_pathway_transfers" }),
  ]);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

  return (
    <div className="mt-6 grid gap-8 [&>*]:min-w-0">
      <Banner searchParams={sp} />
      <section aria-labelledby="planned">
        <h2 id="planned" className="text-xl font-bold">Handovers you are arranging ({handovers?.length ?? 0})</h2>
        {(handovers ?? []).length === 0 && <Card className="mt-3"><p>None planned.</p></Card>}
        <ul className="mt-3 grid gap-4">
          {(handovers ?? []).map((h) => (
            <li key={h.id}><Card>
              <h3 className="text-lg font-bold">{h.listing?.item?.title} → {h.request?.title}</h3>
              <p className="text-sm text-ink-soft">{PLACES[h.handover_place ?? "other"]} · {h.handover_planned_for ?? "date not set"}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {(["donor", "recipient"] as const).map((side) => {
                  const done = side === "donor" ? h.donor_confirmed_at : h.recipient_confirmed_at;
                  const how = side === "donor" ? h.donor_confirmation : h.recipient_confirmation;
                  return (
                    <div key={side} className="rounded-card border border-line-soft bg-surface p-3">
                      <p className="font-semibold">{side === "donor" ? "Giver" : "Receiver"}: {done ? `confirmed (${how?.replace("_", " ")})` : "not yet confirmed"}</p>
                      {!done && (
                        <form action={confirmHandover} className="mt-2 grid gap-2">
                          <input type="hidden" name="handover_id" value={h.id} /><input type="hidden" name="side" value={side} />
                          <label className={label} htmlFor={`m-${h.id}-${side}`}>How did they confirm?</label>
                          <select id={`m-${h.id}-${side}`} name="method" className={input}>
                            <option value="phone_call">Phone call</option><option value="in_person">In person</option><option value="whatsapp_message">WhatsApp message</option>
                          </select>
                          <label className="flex min-h-11 items-start gap-3 text-sm">
                            <input type="checkbox" name="checklist" className="mt-1 size-5 shrink-0 accent-primary" />
                            <span>Safety checklist done: item checked at handover, nothing was paid, both felt safe.</span>
                          </label>
                          <div><button className={btnOutline}>Record confirmation</button></div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
              <details className="mt-3"><summary className="min-h-11 cursor-pointer text-sm font-semibold text-danger">Cancel this handover</summary>
                <form action={cancelHandover} className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="handover_id" value={h.id} />
                  <div className="grow"><label className={label} htmlFor={`c-${h.id}`}>Reason</label><input id={`c-${h.id}`} name="reason" required className={input} /></div>
                  <button className={btnDanger}>Cancel handover</button>
                </form>
              </details>
            </Card></li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="open">
        <h2 id="open" className="text-xl font-bold">Open requests ({reqs?.length ?? 0})</h2>
        {(reqs ?? []).length === 0 && <Card className="mt-3"><p>No open requests.</p></Card>}
        <ul className="mt-3 grid gap-4">
          {(reqs ?? []).map((r) => {
            const pathway = r.category?.policy?.pathway ?? "REVIEW_REQUIRED";
            const suggestions = r.matches.filter((m) => m.status === "suggested" && m.listing?.status === "available").sort((a, b) => b.score - a.score);
            return (
              <li key={r.id}><Card>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">{r.title}</h3><Pathway value={pathway} />
                  {r.assisted_contact_id && <span className="rounded-full bg-line-soft px-2 py-0.5 text-sm font-semibold">Held record</span>}
                  {r.urgency === "urgent" && <span className="rounded-full bg-sun-soft px-2 py-0.5 text-sm font-semibold text-amber">Urgent</span>}
                </div>
                <p className="text-sm text-ink-soft">{r.category?.name_en} · {r.locality?.name_en}{r.age_band ? ` · age ${r.age_band.replace("_", " to ").replace("plus", "and over")}` : ""}</p>
                {r.details && <p className="mt-1">{r.details}</p>}
                {suggestions.length === 0 ? (
                  <p className="mt-2 text-sm">No matching items yet. It will be suggested automatically when one is approved.</p>
                ) : (
                  <ul className="mt-3 grid gap-3">
                    {suggestions.map((m) => (
                      <li key={m.listing!.id} className="rounded-card border border-line-soft bg-surface p-3">
                        <p className="font-semibold">{m.listing!.item?.title} <span className="font-normal text-ink-soft">({m.listing!.item?.condition.replace("_", " ")}, {m.listing!.locality?.name_en})</span></p>
                        <p className="text-sm text-ink-soft">Why: same category, {DISTANCE[m.reasons.distance]}{m.reasons.age_band_fits ? ", suits the age range" : ""}</p>
                        {(r.assisted_contact_id || m.listing!.assisted_contact_id) ? (
                          pathway === "REVIEW_REQUIRED" && flag !== true ? (
                            <p className="mt-2 text-sm font-semibold text-amber">Review-required items can&apos;t be handed over until review transfers are switched on.</p>
                          ) : (
                            <form action={planHandover} className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                              <input type="hidden" name="listing_id" value={m.listing!.id} /><input type="hidden" name="request_id" value={r.id} />
                              <div><label className={label} htmlFor={`p-${r.id}-${m.listing!.id}`}>Where</label>
                                <select id={`p-${r.id}-${m.listing!.id}`} name="place" className={input}>
                                  {Object.entries(PLACES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </select></div>
                              <div><label className={label} htmlFor={`d-${r.id}-${m.listing!.id}`}>When</label>
                                <input id={`d-${r.id}-${m.listing!.id}`} type="date" name="date" min={today} required className={input} /></div>
                              <button className={btn}>Plan handover</button>
                            </form>
                          )
                        ) : (
                          <p className="mt-2 text-sm text-ink-soft">Both are members: they arrange this in the app.</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card></li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
