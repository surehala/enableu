import { Suspense } from "react";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@/components/admin/ui";

export const metadata = { title: "Coordinator overview" };

type Dashboard = {
  listings_waiting: number; listings_overdue: number; oldest_waiting_hours: number;
  open_requests: number; open_requests_no_match: number; active_exchanges: number;
  coordinator_requested: number; planned_coordinated: number; open_reports: number;
  submissions_this_week: number; weekly_cap: number; minutes_this_week: number;
};

export default function AdminHome() {
  return (
    <>
      <h1 className="text-3xl font-bold">Overview</h1>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body /></Suspense>
    </>
  );
}

async function Body() {
  await requireStaff();
  const db = await createSupabaseServerClient();
  // Fallback for the daily job: erase details of people who withdrew over 90 days ago.
  await db.rpc("erase_withdrawn_contacts");
  const [{ data: d }, { data: split }] = await Promise.all([
    db.rpc("get_admin_dashboard").single<Dashboard>(),
    db.rpc("get_admin_impact_split").single<{ via_app: number; via_coordinator: number }>(),
  ]);
  if (!d) return <p className="mt-4">The dashboard could not be loaded.</p>;
  const hours = (d.minutes_this_week / 60).toFixed(1);
  const tiles: { label: string; value: string; note: string; href: string; warn?: boolean }[] = [
    { label: "Listings waiting for review", value: String(d.listings_waiting),
      note: d.listings_overdue ? `${d.listings_overdue} past the 72-hour promise` : d.listings_waiting ? `Oldest waiting ${d.oldest_waiting_hours} hours` : "Nothing waiting",
      href: "/en/admin/listings", warn: d.listings_overdue > 0 },
    { label: "Open requests", value: String(d.open_requests), note: `${d.open_requests_no_match} with no match yet`, href: "/en/admin/requests" },
    { label: "Handovers in progress", value: String(d.active_exchanges + d.planned_coordinated),
      note: `${d.coordinator_requested} members asked for a coordinator · ${d.planned_coordinated} run by you`, href: "/en/admin/requests",
      warn: d.coordinator_requested > 0 },
    { label: "Open safety reports", value: String(d.open_reports), note: d.open_reports ? "Exchanges paused until resolved" : "None", href: "/en/admin/audit", warn: d.open_reports > 0 },
    { label: "Submissions this week", value: `${d.submissions_this_week} of ${d.weekly_cap}`, note: "Weekly cap protects your time", href: "/en/admin/categories" },
    { label: "Your time this week", value: `${hours} h`, note: "Target: under 5 hours", href: "/en/admin/time", warn: d.minutes_this_week > 300 },
  ];
  return (
    <>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className={`block h-full rounded-card border-2 bg-raised p-4 hover:border-primary ${t.warn ? "border-amber" : "border-line-soft"}`}>
              <span className="block text-sm font-semibold text-ink-soft">{t.label}</span>
              <span className="mt-1 block text-3xl font-bold">{t.value}</span>
              <span className={`mt-1 block text-sm ${t.warn ? "font-semibold text-amber" : "text-ink-soft"}`}>{t.note}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Card className="mt-6">
        <h2 className="text-lg font-bold">Completed handovers</h2>
        <p className="mt-1">
          {split?.via_app ?? 0} confirmed by both members in the app · {split?.via_coordinator ?? 0} confirmed through a coordinator.
          Test records are never counted.
        </p>
      </Card>
    </>
  );
}
