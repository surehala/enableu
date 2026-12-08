import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@/components/admin/ui";

export const metadata = { title: "Audit log" };

const TABLES: Record<string, string> = {
  listings: "Listing", exchanges: "Member exchange", interests: "Interest", organizations: "Organisation",
  category_policies: "Safety pathway", staff_roles: "Staff role", reports: "Safety report", feature_flags: "Switch",
  app_settings: "Setting", inspections: "Inspection", need_requests: "Request",
  assisted_contacts: "Held record", coordinated_handovers: "Coordinated handover",
};

export default function Audit() {
  return (
    <>
      <h1 className="text-3xl font-bold">Audit log</h1>
      <p className="mt-2 max-w-3xl text-ink-soft">The latest 100 changes to status, permissions and safety settings. Personal details are never copied here, only that they changed.</p>
      <Suspense fallback={<p className="mt-4">Loading…</p>}><Body /></Suspense>
    </>
  );
}

async function Body() {
  await requireStaff();
  const db = await createSupabaseServerClient();
  const { data } = await db.from("audit_events").select("id, actor_id, table_name, record_id, action, old_status, new_status, changes, created_at")
    .order("created_at", { ascending: false }).limit(100);
  if (!data?.length) return <Card className="mt-4"><p>No changes recorded yet.</p></Card>;
  const fmt = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  // Focusable so keyboard users can scroll the table sideways on small screens (WCAG 2.1.1).
  return (
    <div role="region" aria-label="Recent changes" tabIndex={0} className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead><tr className="border-b-2 border-line"><th className="p-2">When (IST)</th><th className="p-2">What</th><th className="p-2">Change</th><th className="p-2">By</th></tr></thead>
        <tbody>
          {data.map((e) => (
            <tr key={e.id} className="border-b border-line-soft align-top">
              <td className="whitespace-nowrap p-2">{fmt.format(new Date(e.created_at))}</td>
              <td className="p-2">{TABLES[e.table_name] ?? e.table_name} <span className="text-ink-soft">{e.action}</span></td>
              <td className="p-2">{e.old_status || e.new_status ? `${e.old_status ?? "new"} → ${e.new_status ?? "removed"}` : Object.keys(e.changes ?? {}).join(", ") || "created"}</td>
              <td className="p-2 font-mono text-xs">{e.actor_id ? e.actor_id.slice(0, 8) : "system"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
