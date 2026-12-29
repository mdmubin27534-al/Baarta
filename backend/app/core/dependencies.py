import logging

import httpx
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import config, security

http = httpx.Client(timeout=10)
bearer = HTTPBearer(auto_error=False)
log = logging.getLogger("baarta")
# Postgres error codes -> safe client messages
ERRORS = {"23514": (422, "Invalid value."), "23503": (422, "Unknown reference."),
          "23505": (409, "Already exists."), "42501": (403, "Not allowed."),
          "P0001": (409, "That change is not allowed.")}


class DB:
    """Calls Supabase with the user's own token, so Row Level Security always applies."""

    def __init__(self, token: str):
        self.headers = {"apikey": config.ANON_KEY, "Authorization": f"Bearer {token}",
                        "Prefer": "return=representation,count=exact"}

    def call(self, method, table, params=None, json=None):
        try:
            r = http.request(method, f"{config.SUPABASE_URL}/rest/v1/{table}",
                             params=params, json=json, headers=self.headers)
        except httpx.HTTPError:
            log.exception("database unreachable")
            raise HTTPException(503, "Service temporarily unavailable.")
        if r.is_success:
            total = r.headers.get("content-range", "").rpartition("/")[2]
            return r.json(), int(total) if total.isdigit() else None
        code = r.json().get("code") if "json" in r.headers.get("content-type", "") else None
        if code == "PGRST103":  # page past the end
            return [], None
        if code not in ERRORS:
            log.error("database error %s %s", r.status_code, code)
        raise HTTPException(*ERRORS.get(code, (502, "Database request failed.")))

    def one(self, method, table, params=None, json=None):
        rows, _ = self.call(method, table, params, json)
        if not rows:
            raise HTTPException(404, "Not found.")
        return rows[0]


def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if not cred:
        raise HTTPException(401, "Sign in required.")
    try:
        claims = security.verify(cred.credentials)
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired session.")
    db = DB(cred.credentials)
    profile = db.one("GET", "profiles", {"id": f"eq.{claims['sub']}"})
    if not profile["is_active"]:
        raise HTTPException(403, "Account disabled.")
    return profile, db


def require(*roles):
    def check(user=Depends(current_user)):
        if user[0]["role"] not in roles:
            raise HTTPException(403, "Not allowed.")
        return user
    return check


def paged(db: DB, table: str, params: dict, page: int, size: int):
    params |= {"order": "created_at.desc,id", "limit": size, "offset": (page - 1) * size}
    rows, total = db.call("GET", table, params)
    return {"data": rows, "meta": {"page": page, "size": size, "total": total}}
