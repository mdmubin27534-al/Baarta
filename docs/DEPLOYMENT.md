# Deployment
1. Database: create a Supabase project, back it up if it holds data, then `supabase db push`. This creates tables, policies and the private image bucket.
2. Auth: turn on email confirmation, set the Site URL, add `<site>/reset-password` as a redirect URL, and point the invite email there too.
3. First admin: register normally, then in the SQL editor: `update profiles set role='admin' where email='you@example.com';`
4. API: `pip install -r requirements.txt`, set the variables in backend/.env.example (ENVIRONMENT=production, CORS_ORIGINS=your site), then
   `uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips <proxy ip>`. Health check: /health. Serve over HTTPS only.
5. Web: set the VITE_ variables, `npm ci && npm run build`, host `dist/`, and rewrite unknown paths to index.html.
6. Backups: enable Supabase backups; also `supabase db dump` before each migration. Image files need their own backup.

# Testing
- API: `cd backend && python -m pytest`; `sh app/tests/integration.sh <empty_db_url>`
- Access rules: `sh supabase/tests/rls.sh <empty_db_url>`
- Web: `cd frontend && npm test`; `npm run e2e -- <empty_db_url>` (uses a local Auth stand-in)

API reference: /docs when ENVIRONMENT is not production.
