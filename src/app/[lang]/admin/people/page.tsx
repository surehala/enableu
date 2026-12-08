import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Banner, Card, btn, btnDanger, btnOutline, input, label } from "@/components/admin/ui";
import { createContact, createHeldListing, createHeldRequest, withdrawContact } from "../actions";

export const metadata = { title: "Held records" };

// Read aloud to the person before recording them. Kept short and plain.
const CONSENT_STATEMENT =
  "EnableU is a free, volunteer-run community. With your permission we will keep your first name, " +
  "phone number and area so a coordinator can arrange giving or receiving equipment for you. We will not " +
  "publish your name or number. We only share your number with the other person if you both agree. " +
  "You can ask us to remove your details at any time. The full terms and privacy notice are available if you would like them.";

type Contact = {
  id: string; display_name: string; phone_e164: string | null; alt_contact_note: string | null;
  preferred_language: string; consent_method: string; consent_recorded_at: string; policy_version: string;
  consent_withdrawn_at: string | null; is_test: boolean; locality: { name_en: string } | null;
  listings: { id: string; status: string; item: { title: string } | null }[];
  need_requests: { id: string; status: string; title: string }[];
};

export default function People({ searchParams }: PageProps<"/[lang]/admin/people">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Held records</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">
        For people who phone or message and can&apos;t or don&apos;t want to use the app. Only coordinators can see this list.
        You own their listings and requests and arrange their handovers.
      </p>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  const [{ data: contacts }, { data: localities }, { data: categories }] = await Promise.all([
    db.from("assisted_contacts")
      .select("id, display_name, phone_e164, alt_contact_note, preferred_language, consent_method, consent_recorded_at, policy_version, consent_withdrawn_at, is_test, locality:localities(name_en), listings(id, status, item:items(title)), need_requests(id, status, title)")
      .order("created_at", { ascending: false }).returns<Contact[]>(),
    db.from("localities").select("id, name_en").eq("active", true).order("name_en"),
    db.from("categories").select("id, name_en, policy:category_policies(pathway)").eq("active", true).order("sort_order")
      .returns<{ id: number; name_en: string; policy: { pathway: string } | null }[]>(),
  ]);
  const cats = (categories ?? []).map((c) => ({ ...c, pathway: c.policy?.pathway ?? "REVIEW_REQUIRED" }));
  const pathwayNote = (p: string) => (p === "DIRECT" ? "" : p === "REVIEW_REQUIRED" ? " (review required)" : " (referral only)");

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div>
        <Banner searchParams={sp} />
        <Card>
          <h2 className="text-xl font-bold">Add a person</h2>
          <form action={createContact} className="mt-3 grid gap-3">
            <div><label className={label} htmlFor="name">First name or nickname</label><input id="name" name="name" required maxLength={60} className={input} /></div>
            <div><label className={label} htmlFor="phone">Mobile number (optional if another way to reach them)</label>
              <input id="phone" name="phone" type="tel" inputMode="numeric" className={input} /></div>
            <div><label className={label} htmlFor="alt">Other way to reach them</label>
              <input id="alt" name="alt" maxLength={200} placeholder="For example: call via daughter, weekdays after 6" className={input} /></div>
            <div><label className={label} htmlFor="locality">Area</label>
              <select id="locality" name="locality" required className={input}>
                <option value="">Choose area</option>
                {(localities ?? []).map((l) => <option key={l.id} value={l.id}>{l.name_en}</option>)}
              </select></div>
            <div><label className={label} htmlFor="language">Language they prefer</label>
              <select id="language" name="language" className={input}>
                <option value="kn">Kannada</option><option value="en">English</option><option value="hi">Hindi</option>
              </select></div>
            <fieldset className="rounded-card border-2 border-amber bg-sun-soft p-3">
              <legend className="px-1 font-semibold">Consent</legend>
              <p className="text-sm">Read this to them:</p>
              <blockquote className="mt-1 border-l-4 border-amber pl-3 text-sm">{CONSENT_STATEMENT}</blockquote>
              <p className="mt-2 text-sm">
                If they want the details, the full{" "}
                <a href="/en/terms" target="_blank" rel="noopener" className="font-semibold text-primary underline underline-offset-4">Terms and Conditions<span className="sr-only"> (opens in a new tab)</span></a>{" "}
                and{" "}
                <a href="/en/privacy" target="_blank" rel="noopener" className="font-semibold text-primary underline underline-offset-4">Privacy notice<span className="sr-only"> (opens in a new tab)</span></a>{" "}
                can be read to them or sent by WhatsApp.
              </p>
              <label className="mt-3 block text-sm font-semibold" htmlFor="consent_method">How did they agree?</label>
              <select id="consent_method" name="consent_method" className={input}>
                <option value="phone_call">On a phone call</option><option value="in_person">In person</option>
                <option value="whatsapp_message">By WhatsApp message</option><option value="written_form">On a written form</option>
              </select>
              <label className="mt-3 flex min-h-11 items-start gap-3">
                <input type="checkbox" name="consent" className="mt-1 size-5 shrink-0 accent-primary" />
                <span>I read the statement and they agreed.</span>
              </label>
            </fieldset>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" name="is_test" className="size-5 accent-primary" /> This is a practice record (never counted)
            </label>
            <div><button className={btn}>Add person</button></div>
          </form>
        </Card>
      </div>

      <div>
        <h2 className="text-xl font-bold">People on the list ({contacts?.length ?? 0})</h2>
        {(contacts ?? []).length === 0 && <Card className="mt-3"><p>No one yet. People you add appear here.</p></Card>}
        <ul className="mt-3 grid gap-4">
          {(contacts ?? []).map((c) => {
            const active = !c.consent_withdrawn_at;
            return (
              <li key={c.id}>
                <Card className={active ? "" : "opacity-70"}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold">{c.display_name}</h3>
                    {c.is_test && <span className="rounded-full bg-line-soft px-2 py-0.5 text-sm font-semibold">Practice</span>}
                    {!active && <span className="rounded-full bg-[#f9dcd9] px-2 py-0.5 text-sm font-semibold text-danger">Consent withdrawn</span>}
                  </div>
                  <p className="mt-1 text-sm">{c.phone_e164 ?? "No phone"}{c.alt_contact_note ? ` · ${c.alt_contact_note}` : ""} · {c.locality?.name_en} · prefers {({ en: "English", kn: "Kannada", hi: "Hindi" } as Record<string, string>)[c.preferred_language]}</p>
                  <p className="text-sm text-ink-soft">
                    Agreed {c.consent_method.replace("_", " ")} on {new Date(c.consent_recorded_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })} (policy {c.policy_version})
                  </p>
                  {(c.listings.length > 0 || c.need_requests.length > 0) && (
                    <ul className="mt-2 list-disc pl-5 text-sm">
                      {c.listings.map((l) => <li key={l.id}>Giving: {l.item?.title} ({l.status.replace("_", " ")})</li>)}
                      {c.need_requests.map((r) => <li key={r.id}>Needs: {r.title} ({r.status})</li>)}
                    </ul>
                  )}
                  {active && (
                    <div className="mt-3 grid gap-2">
                      <details className="rounded-card border border-line-soft bg-surface p-3">
                        <summary className="min-h-11 cursor-pointer font-semibold">Add an item they are giving</summary>
                        <form action={createHeldListing} className="mt-3 grid gap-3">
                          <input type="hidden" name="contact_id" value={c.id} />
                          <div><label className={label} htmlFor={`lc-${c.id}`}>Category</label>
                            <select id={`lc-${c.id}`} name="category" required className={input}>
                              {cats.filter((k) => k.pathway !== "REFERRAL_ONLY").map((k) => <option key={k.id} value={k.id}>{k.name_en}{pathwayNote(k.pathway)}</option>)}
                            </select></div>
                          <div><label className={label} htmlFor={`lt-${c.id}`}>What is it?</label><input id={`lt-${c.id}`} name="title" required minLength={3} maxLength={90} className={input} /></div>
                          <div><label className={label} htmlFor={`ld-${c.id}`}>Description</label><textarea id={`ld-${c.id}`} name="description" maxLength={2000} rows={2} className={input} /></div>
                          <div><label className={label} htmlFor={`lk-${c.id}`}>Condition</label>
                            <select id={`lk-${c.id}`} name="condition" className={input}>
                              <option value="like_new">Like new</option><option value="good">Good</option><option value="fair">Fair</option><option value="needs_repair">Needs repair</option>
                            </select></div>
                          <div><label className={label} htmlFor={`lf-${c.id}`}>Known defects</label><input id={`lf-${c.id}`} name="defects" maxLength={1000} className={input} /></div>
                          <label className="flex min-h-11 items-start gap-3 text-sm">
                            <input type="checkbox" name="ownership" className="mt-1 size-5 shrink-0 accent-primary" />
                            <span>They confirmed it is theirs to give away.</span>
                          </label>
                          <p className="text-sm text-ink-soft">Referral-only categories are left out: hearing aids, prostheses and clinical devices can&apos;t be listed.</p>
                          <div><button className={btnOutline}>Add item for review</button></div>
                        </form>
                      </details>
                      <details className="rounded-card border border-line-soft bg-surface p-3">
                        <summary className="min-h-11 cursor-pointer font-semibold">Add something they need</summary>
                        <form action={createHeldRequest} className="mt-3 grid gap-3">
                          <input type="hidden" name="contact_id" value={c.id} />
                          <div><label className={label} htmlFor={`rc-${c.id}`}>Category</label>
                            <select id={`rc-${c.id}`} name="category" required className={input}>
                              {cats.map((k) => <option key={k.id} value={k.id}>{k.name_en}{pathwayNote(k.pathway)}</option>)}
                            </select></div>
                          <div><label className={label} htmlFor={`rt-${c.id}`}>What do they need?</label><input id={`rt-${c.id}`} name="title" required minLength={3} maxLength={90} className={input} /></div>
                          <div><label className={label} htmlFor={`rd-${c.id}`}>Practical needs (size, folding, stairs). Never a diagnosis.</label><textarea id={`rd-${c.id}`} name="details" maxLength={1000} rows={2} className={input} /></div>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <div><label className={label} htmlFor={`rf-${c.id}`}>For</label>
                              <select id={`rf-${c.id}`} name="requested_for" className={input}>
                                <option value="self">Themselves</option><option value="child">Their child</option><option value="parent">Their parent</option><option value="other_family">Other family</option><option value="someone_else">Someone else</option>
                              </select></div>
                            <div><label className={label} htmlFor={`ra-${c.id}`}>Age range</label>
                              <select id={`ra-${c.id}`} name="age" className={input}>
                                <option value="">Not given</option><option value="0_5">0 to 5</option><option value="6_12">6 to 12</option><option value="13_17">13 to 17</option><option value="18_59">18 to 59</option><option value="60_plus">60 and over</option>
                              </select></div>
                            <div><label className={label} htmlFor={`ru-${c.id}`}>How soon</label>
                              <select id={`ru-${c.id}`} name="urgency" className={input}>
                                <option value="when_possible">When possible</option><option value="within_a_month">Within a month</option><option value="urgent">Urgent</option>
                              </select></div>
                          </div>
                          <div><button className={btnOutline}>Add request</button></div>
                        </form>
                      </details>
                      <details className="rounded-card border border-line-soft bg-surface p-3">
                        <summary className="min-h-11 cursor-pointer font-semibold text-danger">They asked to be removed</summary>
                        <form action={withdrawContact} className="mt-3 grid gap-3">
                          <input type="hidden" name="contact_id" value={c.id} />
                          <p className="text-sm">This stops their open listings, requests and planned handovers. The record stays, marked withdrawn, for the audit trail.</p>
                          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="confirm" className="size-5 accent-primary" /> Yes, they withdrew consent</label>
                          <div><button className={btnDanger}>Withdraw consent</button></div>
                        </form>
                      </details>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
