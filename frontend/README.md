# Baarta web
    npm install
    cp .env.example .env     # project URL, anon key, API address
    npm run dev              # http://localhost:5173
    npm test && npm run build

In Supabase Auth URL settings, allow <site>/reset-password as a redirect URL.
Hosting must serve index.html for unknown paths.
