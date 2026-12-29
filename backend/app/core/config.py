import os

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")  # empty = verify with the project's public keys
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
PRODUCTION = os.getenv("ENVIRONMENT") == "production"
SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")  # server only; used to invite staff
