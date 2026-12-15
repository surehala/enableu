import { execFileSync } from "node:child_process";

// Local Supabase only. These helpers refuse to run against anything else.
const DB_URL = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
if (!/@(127\.0\.0\.1|localhost):54322\//.test(DB_URL)) {
  throw new Error("E2E database helpers only run against a local Supabase database.");
}

export function sql(query: string): string {
  return execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-Atc", query], { encoding: "utf8" }).trim();
}

export function localSupabaseAvailable(): boolean {
  try {
    sql("select 1");
    return true;
  } catch {
    return false;
  }
}

/** Remove a test member so each run starts from a clean sign-up. */
export function resetTestPhone(phone: string) {
  sql(`delete from auth.users where phone = '${phone.replace(/\D/g, "")}'`);
}
