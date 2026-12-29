#!/bin/sh
# Needs psql, postgrest, the backend's Python environment and an EMPTY database. Usage: sh e2e/run.sh <db_url>
set -e
cd "$(dirname "$0")/.."
cat ../supabase/tests/stub.sql ../supabase/migrations/*.sql | psql "$1" -q -v ON_ERROR_STOP=1
export SECRET=test-secret-that-is-at-least-32-bytes
PGRST_DB_URI="$1" PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_SERVER_PORT=3999 PGRST_JWT_SECRET=$SECRET postgrest >/dev/null 2>&1 & A=$!
sleep 3
python e2e/gateway.py "$1" & B=$!
(cd ../backend && SUPABASE_URL=http://localhost:54321 SUPABASE_ANON_KEY=anon SUPABASE_JWT_SECRET=$SECRET exec python -m uvicorn app.main:app --port 8000 --log-level warning) & C=$!
trap "kill $A $B $C" EXIT
sleep 3
VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_ANON_KEY=anon VITE_API_BASE_URL=http://localhost:8000 npx playwright test
