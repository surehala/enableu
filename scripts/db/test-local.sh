#!/usr/bin/env bash
# Run the database tests on a throwaway local PostgreSQL 16, without Docker.
# Needs: PostgreSQL 16 server binaries and pgTAP (pg_prove).
# With the Supabase CLI and Docker you can instead run: supabase test db
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(pg_config --bindir 2>/dev/null || echo /usr/lib/postgresql/16/bin)}"
PORT="${PGPORT_TEST:-54329}"
DATA="$(mktemp -d /tmp/enableu-pg-XXXXXX)"
RUNAS=()
if [ "$(id -u)" = "0" ]; then
  chown postgres "$DATA"
  RUNAS=(runuser -u postgres --)
fi

cleanup() { "${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

"${RUNAS[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust >/dev/null
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -w start >/dev/null

PSQL=(psql -h /tmp -p "$PORT" -U postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -d postgres -c "create database enableu_test"
"${PSQL[@]}" -d enableu_test -f "$ROOT/scripts/db/local-supabase-stub.sql"
# Like Supabase, keep pgTAP in the extensions schema, callable by test roles.
"${PSQL[@]}" -d enableu_test -c "create extension pgtap with schema extensions; grant execute on all functions in schema extensions to anon, authenticated; alter database enableu_test set search_path = public, extensions"

for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate: $(basename "$f")"
  "${PSQL[@]}" -d enableu_test -f "$f"
done

if [ "${1:-}" = "--migrate-only" ]; then exit 0; fi

pg_prove -h /tmp -p "$PORT" -U postgres -d enableu_test "$ROOT"/supabase/tests/*.sql
