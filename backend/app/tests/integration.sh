#!/bin/sh
# Needs psql and postgrest on PATH, and an EMPTY throwaway database. Usage: sh app/tests/integration.sh <db_url>
set -e
cd "$(dirname "$0")/../.."
cat ../supabase/tests/stub.sql ../supabase/migrations/*.sql - <<'SQL' | psql "$1" -q -v ON_ERROR_STOP=1
insert into auth.users(id) select ('00000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,4) n;
update profiles set role='authority' where id::text like '%3';
update profiles set role='admin' where id::text like '%4';
insert into authority_assignments(authority_id,district) values ('00000000-0000-0000-0000-000000000003','Sylhet');
SQL
PGRST_DB_URI="$1" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_SERVER_PORT=3999 \
  PGRST_JWT_SECRET=test-secret-that-is-at-least-32-bytes PGRST_JWT_AUD=authenticated postgrest >/dev/null 2>&1 &
trap "kill $!" EXIT
sleep 3
python -m app.tests.integration
