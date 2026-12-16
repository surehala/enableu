import { Suspense } from "react";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Banner, Card, btn, btnDanger, btnOutline, hoursSince, input, label } from "@/components/admin/ui";
import { resolveReport } from "../actions";

export const metadata = { title: "Reports" };

const REASONS: Record<string, string> = {
  unsafe_item: "Item looks unsafe", not_as_described: "Not as described", asked_for_payment: "Asked for money for the item",
  harassment: "Rude, threatening or unwanted behaviour", privacy: "Private details shared", spam_or_broker: "Spam or reseller",
  no_show: "Didn't turn up", other: "Something else",
};

type Report = { id: string; target_type: string; target_id: string; reason: string; details: string | null; status: string; created_at: string };

export default function Reports({ searchParams }: PageProps<"/[lang]/admin/reports">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Reports</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">
        Safety and money reports hide a listing straight away; a report on a handover pauses it. Contact the people
        involved before you decide. Your note is kept in the audit log.
      </p>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  const { data } = await db.from("reports").select("id, target_type, target_id, reason, details, status, created_at")
    .in("status", ["open", "investigating"]).order("created_at", { ascending: true }).returns<Report[]>();
  const rows = data ?? [];

  // Titles for what was reported.
  const listingIds = rows.filter((r) => r.target_type === "listing").map((r) => r.target_id);
  const exIds = rows.filter((r) => r.target_type === "exchange").map((r) => r.target_id);
  const { data: exs } = exIds.length ? await db.from("exchanges").select("id, listing_id, status").in("id", exIds) : { data: [] };
  const allListingIds = [...listingIds, ...(exs ?? []).map((e) => e.listing_id as string)];
  const { data: ls } = allListingIds.length
    ? await db.from("listings").select("id, status, item:items(title)").in("id", allListingIds).returns<{ id: string; status: string; item: { title: string } | null }[]>()
    : { data: [] };
  const listing = new Map((ls ?? []).map((l) => [l.id, l]));
  const exchange = new Map((exs ?? []).map((e) => [e.id as string, e]));

  return (
    <div className="mt-6">
      <Banner searchParams={sp} />
      {rows.length === 0 && <Card><p>No open reports.</p></Card>}
      <ul className="grid gap-4">
        {rows.map((r) => {
          const ex = r.target_type === "exchange" ? exchange.get(r.target_id) : undefined;
          const l = listing.get(ex ? (ex.listing_id as string) : r.target_id);
          const age = hoursSince(r.created_at);
          return (
            <li key={r.id}>
              <Card>
                <h2 className="text-xl font-bold">{REASONS[r.reason] ?? r.reason}</h2>
                <p className={`mt-1 text-sm ${age >= 24 ? "font-semibold text-danger" : "text-ink-soft"}`}>
                  {age} hours ago · about a {r.target_type === "exchange" ? "handover" : r.target_type}
                  {l ? <> · <Link className="underline" href={`/en/items/${l.id}`}>{l.item?.title ?? "listing"}</Link> (listing {l.status})</> : null}
                  {ex ? <> · handover {String(ex.status).replace("_", " ")}</> : null}
                </p>
                {r.details && <p className="mt-2 whitespace-pre-line">“{r.details}”</p>}
                <form action={resolveReport} className="mt-4 grid gap-3">
                  <input type="hidden" name="report_id" value={r.id} />
                  <div>
                    <label className={label} htmlFor={`note-${r.id}`}>What you found and did (needed to restore or remove)</label>
                    <input id={`note-${r.id}`} name="note" className={input} maxLength={500} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button name="action" value="restore" className={btn}>Nothing wrong: restore</button>
                    <button name="action" value="remove" className={btnDanger}>Uphold: hide listing{r.target_type === "exchange" ? " and cancel handover" : ""}</button>
                    <button name="action" value="note" className={btnOutline}>Close without changes</button>
                  </div>
                </form>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
