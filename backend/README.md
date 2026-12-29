# Baarta API
Python 3.10+.

    python -m venv .venv && . .venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env      # fill in your values
    uvicorn app.main:app --reload --env-file .env
    python -m pytest

Docs at /docs (off in production). Behind a proxy, run uvicorn with --proxy-headers and
--forwarded-allow-ips so rate limiting sees real client addresses.

Integration test (needs psql, PostgREST 12, empty database): sh app/tests/integration.sh <db_url>
