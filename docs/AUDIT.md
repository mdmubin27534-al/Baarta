# Baarta: audit and migration plan

Read: server.js, lib/, scripts/. Not yet reviewed: EJS views, CSS.

## Existing features
Citizen signup/sign-in, staff sign-in, reports, authority status and notes, center directory with district filter and submission, donation pledges (BDT: water 20, food 60, candle 15), keyword chatbot, Q&A admin, center admin, analytics, profile and password.

## Problems found
- Authorities can see and update reports from every district.
- No status history; a resolved report can be reopened.
- No sign-in rate limit; session cookie has no Secure flag; no CSRF token.
- District and text lengths are not validated.
- A corrupt db.json is silently overwritten with demo data.
- The ZIP ships a session secret and user data. Rotate the secret if this app was ever deployed.
- Demo chatbot answers state river levels and evacuation routes as fact. Do not import them.

## Architecture
React (Vite) -> FastAPI /api/v1 -> Supabase (Auth, Postgres with RLS, Storage).
FastAPI verifies the token and queries as the user, so RLS still applies. The service-role key is only for staff provisioning, role and status changes.

## Data mapping
users -> Supabase Auth + profiles (old password hashes are not carried over; users reset). reports -> reports + history. centers -> relief_centers / center_submissions. donations -> donations. qa -> qa_entries.

## Setup
`supabase db push` applies supabase/migrations. Test on an empty throwaway database: `sh supabase/tests/rls.sh <db_url>`.

## Remaining
Backend endpoints are complete. Not tested against real Supabase: sign-in, Storage, staff invitations. All screens, an end-to-end test and deployment notes are in place. Not verified on a real Supabase project: Auth, emails, Storage, invitations.
