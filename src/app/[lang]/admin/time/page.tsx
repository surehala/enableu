import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Banner, Card, btn, daysAgoIso, input, label } from "@/components/admin/ui";
import { logTime } from "../actions";

export const metadata = { title: "Time log" };

const CONTEXTS = { listing_review: "Reviewing listings", coordination: "Coordinating people and handovers", exchange: "Member exchanges", report: "Safety reports", organization: "Organisations", other: "Other" } as Record<string, string>;

export default function TimeLog({ searchParams }: PageProps<"/[lang]/admin/time">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Time log</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">The pilot plan assumes under 5 hours a week. Logging time shows whether that holds, and is evidence for partners and CSR funders.</p>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body searchParams={searchParams} /></Suspense>
    </>
  );
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff();
  const sp = await searchParams;
  const db = await createSupabaseServerClient();
  const since = daysAgoIso(28);
  const { data } = await db.from("admin_time_logs").select("id, minutes, context_type, note, logged_at").gte("logged_at", since).order("logged_at", { ascending: false });
  const rows = data ?? [];
  const byContext = Object.entries(rows.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.context_type]: (acc[r.context_type] ?? 0) + r.minutes }), {}));
  const total = rows.reduce((s, r) => s + r.minutes, 0);
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <div>
        <Banner searchParams={sp} />
        <Card>
          <h2 className="text-xl font-bold">Log time</h2>
          <form action={logTime} className="mt-3 grid gap-3">
            <div><label className={label} htmlFor="minutes">Minutes</label><input id="minutes" name="minutes" type="number" min={1} max={600} required inputMode="numeric" className={input} /></div>
            <div><label className={label} htmlFor="context">Spent on</label>
              <select id="context" name="context" className={input}>{Object.entries(CONTEXTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className={label} htmlFor="note">Note (optional, no personal details)</label><input id="note" name="note" maxLength={500} className={input} /></div>
            <div><button className={btn}>Log time</button></div>
          </form>
        </Card>
      </div>
      <Card>
        <h2 className="text-xl font-bold">Last 4 weeks: {(total / 60).toFixed(1)} hours</h2>
        {byContext.length === 0 ? <p className="mt-2">Nothing logged yet.</p> : (
          <ul className="mt-3 grid gap-2">
            {byContext.sort((a, b) => b[1] - a[1]).map(([k, m]) => (
              <li key={k}>
                <div className="flex justify-between text-sm"><span>{CONTEXTS[k] ?? k}</span><span className="tabular-nums">{(m / 60).toFixed(1)} h</span></div>
                <div className="mt-1 h-2 rounded-full bg-line-soft"><div className="h-2 rounded-full bg-primary" style={{ width: `${Math.round((m / total) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
