"""Test-only stand-in for Supabase: minimal Auth plus a proxy to PostgREST. Never deploy."""
import subprocess, sys, time, uuid

import httpx, jwt, uvicorn
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware

DB, SECRET = sys.argv[1], "test-secret-that-is-at-least-32-bytes"
app, users = FastAPI(), {}
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def sql(query, **v):
    args = [a for k, x in v.items() for a in ("-v", f"{k}={x}")]
    subprocess.run(["psql", DB, "-q", "-v", "ON_ERROR_STOP=1", *args], input=query, text=True, check=True)


def add(email, password, data, role="citizen"):
    uid = str(uuid.uuid4())
    sql("insert into auth.users values (:'id', :'e', json_build_object('full_name', :'n', 'district', :'d')); update profiles set role=:'r' where id=:'id';",
        id=uid, e=email, n=data.get("full_name", ""), d=data.get("district", ""), r=role)
    users[email] = (password, uid)
    return uid


def session(email):
    uid, exp = users[email][1], int(time.time()) + 3600
    token = jwt.encode({"sub": uid, "email": email, "aud": "authenticated", "role": "authenticated",
                        "iss": "http://localhost:54321/auth/v1", "exp": exp}, SECRET, "HS256")
    user = {"id": uid, "email": email, "aud": "authenticated"}
    return {"access_token": token, "refresh_token": "r", "token_type": "bearer", "expires_in": 3600, "expires_at": exp, "user": user}


@app.post("/auth/v1/signup")
def signup(body: dict):
    add(body["email"], body["password"], body.get("data", {}))
    return session(body["email"])


@app.post("/auth/v1/token")
def token(body: dict):
    if users.get(body.get("email"), (None,))[0] != body.get("password"):
        raise HTTPException(400, "Invalid login credentials")
    return session(body["email"])


@app.post("/auth/v1/logout", status_code=204)
def logout():
    pass


@app.api_route("/rest/v1/{path:path}", methods=["GET", "POST", "PATCH", "DELETE"])
async def rest(path: str, request: Request):
    keep = {k: v for k, v in request.headers.items() if k in ("authorization", "prefer", "content-type")}
    async with httpx.AsyncClient() as c:
        r = await c.request(request.method, f"http://127.0.0.1:3999/{path}", params=request.query_params,
                            content=await request.body(), headers=keep)
    return Response(r.content, r.status_code, {k: v for k, v in r.headers.items() if k in ("content-type", "content-range")})


add("admin@test.local", "Password123", {"full_name": "Admin"}, "admin")
uid = add("authority@test.local", "Password123", {"full_name": "Officer"}, "authority")
sql("insert into authority_assignments(authority_id, district) values (:'id', 'Sylhet');", id=uid)
uvicorn.run(app, port=54321, log_level="warning")
