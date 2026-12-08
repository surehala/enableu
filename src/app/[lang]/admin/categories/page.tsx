import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Banner, Card, Pathway, btnOutline, input, label } from "@/components/admin/ui";
import { setFlag, setPathway } from "../actions";

export const metadata = { title: "Categories and switches" };

// Mirrors the database lock (migration 20261208000200): these need a reviewed change.
const LOCKED = new Set(["payments", "resale", "ai_listing_assist", "whatsapp_messaging", "public_launch"]);

type Cat = { id: number; slug: string; name_en: string; name_kn: string | null; name_hi: string | null; translation_status: string;
  policy: { pathway: string; signed_off_by: string | null; signed_off_at: string | null } | null };

export default function Categories({ searchParams }: PageProps<"/[lang]/admin/categories">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Categories and switches</h1>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  const [{ data: cats }, { data: flags }, { data: isAdmin }] = await Promise.all([
    db.from("categories").select("id, slug, name_en, name_kn, name_hi, translation_status, policy:category_policies(pathway, signed_off_by, signed_off_at)")
      .order("sort_order").returns<Cat[]>(),
    db.from("feature_flags").select("key, enabled, description, updated_at").order("key"),
    db.rpc("is_admin"),
  ]);
  return (
    <div className="mt-4 grid gap-8 [&>*]:min-w-0">
      <Banner searchParams={sp} />
      <section aria-labelledby="cats">
        <h2 id="cats" className="text-xl font-bold">Safety pathways</h2>
        <p className="mt-1 max-w-3xl text-ink-soft">
          You can always make a category stricter. Making one Direct needs the name of the qualified advisor who approved it.
          A category with no pathway is treated as review required.
        </p>
        <div className="relative mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead><tr className="border-b-2 border-line text-sm"><th className="p-2">Category</th><th className="p-2">Now</th><th className="p-2">Signed off by</th><th className="p-2">Change to</th></tr></thead>
            <tbody>
              {(cats ?? []).map((c) => (
                <tr key={c.id} className="border-b border-line-soft align-top">
                  <td className="p-2"><span className="font-semibold">{c.name_en}</span>
                    <span className="block text-sm text-ink-soft"><span lang="kn">{c.name_kn}</span> · <span lang="hi">{c.name_hi}</span>{c.translation_status !== "reviewed" ? " (machine draft)" : ""}</span></td>
                  <td className="p-2"><Pathway value={c.policy?.pathway ?? "REVIEW_REQUIRED"} />{!c.policy && <span className="block text-sm text-ink-soft">No policy set</span>}</td>
                  <td className="p-2 text-sm">{c.policy?.signed_off_by ?? "Not signed off"}</td>
                  <td className="p-2">
                    {isAdmin ? (
                      <form action={setPathway} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="category_id" value={c.id} />
                        <div><label className="sr-only" htmlFor={`pw-${c.id}`}>New pathway for {c.name_en}</label>
                          <select id={`pw-${c.id}`} name="pathway" defaultValue={c.policy?.pathway ?? "REVIEW_REQUIRED"} className={input}>
                            <option value="DIRECT">Direct</option><option value="REVIEW_REQUIRED">Review required</option><option value="REFERRAL_ONLY">Referral only</option>
                          </select></div>
                        <div><label className="sr-only" htmlFor={`so-${c.id}`}>Advisor sign-off for {c.name_en}</label>
                          <input id={`so-${c.id}`} name="signed_off_by" defaultValue={c.policy?.signed_off_by ?? ""} placeholder="Advisor name, role" className={input} /></div>
                        <button className={btnOutline}>Save</button>
                      </form>
                    ) : <span className="text-sm text-ink-soft">Admins only</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="flags">
        <h2 id="flags" className="text-xl font-bold">Switches</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {(flags ?? []).map((f) => {
            const locked = LOCKED.has(f.key);
            return (
              <li key={f.key}><Card>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold">{f.key.replaceAll("_", " ")}</h3>
                  <span className={`rounded-full px-2 py-0.5 text-sm font-semibold ${f.enabled ? "bg-[#d7f0e9] text-primary-strong" : "bg-line-soft"}`}>{f.enabled ? "On" : "Off"}</span>
                </div>
                <p className="mt-1 text-sm">{f.description}</p>
                {locked ? (
                  <p className="mt-2 text-sm font-semibold text-amber">Locked. Needs the launch gates or a reviewed change, not a click.</p>
                ) : isAdmin ? (
                  <form action={setFlag} className="mt-2">
                    <input type="hidden" name="key" value={f.key} /><input type="hidden" name="enabled" value={String(!f.enabled)} />
                    <button className={btnOutline}>{f.enabled ? "Turn off" : "Turn on"}</button>
                  </form>
                ) : null}
              </Card></li>
            );
          })}
        </ul>
      </section>
      <p className="text-sm text-ink-soft"><span className={label}>Every change here is recorded in the audit log with who made it and when.</span></p>
    </div>
  );
}
