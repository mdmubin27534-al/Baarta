import json
import time

import httpx
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core import config, dependencies
from app.main import app, hits

config.SUPABASE_URL, config.JWT_SECRET = "http://sb.test", "test-secret-that-is-at-least-32-bytes"
api = TestClient(app)
ID = "00000000-0000-0000-0000-000000000001"
state = {}


def fake_supabase(req):
    state["last"] = req
    if req.url.path.endswith("/profiles"):
        return httpx.Response(200, json=[{"id": ID, "role": state["role"], "is_active": state["active"]}])
    return state["reply"]


@pytest.fixture(autouse=True)
def setup():
    hits.clear()
    state.update(role="citizen", active=True, reply=httpx.Response(200, json=[{"id": ID}]))
    dependencies.http = httpx.Client(transport=httpx.MockTransport(fake_supabase))


def auth(secret=None, **over):
    claims = {"sub": ID, "aud": "authenticated", "iss": "http://sb.test/auth/v1", "exp": time.time() + 60} | over
    return {"Authorization": "Bearer " + jwt.encode(claims, secret or config.JWT_SECRET, "HS256")}


@pytest.mark.parametrize("headers", [{}, auth(exp=1), auth(aud="anon"), auth(iss="evil"),
                                     auth(secret="wrong-secret-that-is-at-least-32-bytes")])
def test_bad_tokens_rejected(headers):
    assert api.get("/api/v1/reports", headers=headers).status_code == 401


def test_disabled_account():
    state["active"] = False
    assert api.get("/api/v1/auth/me", headers=auth()).status_code == 403


def test_create_uses_user_token_and_rejects_spoofed_fields():
    body = {"category": "Road blocked", "title": "x", "district": "Feni"}
    h = auth()
    assert api.post("/api/v1/reports", json=body, headers=h).status_code == 201
    assert state["last"].headers["authorization"] == h["Authorization"]
    assert "reporter_id" not in json.loads(state["last"].content)
    for extra in ({"reporter_id": ID}, {"status": "Resolved"}, {"title": "  "}):
        assert api.post("/api/v1/reports", json=body | extra, headers=h).status_code == 422


def test_roles():
    url = f"/api/v1/reports/{ID}/status"
    assert api.patch(url, json={"status": "Resolved"}, headers=auth()).status_code == 403
    state["role"] = "authority"
    assert api.patch(url, json={"status": "Resolved"}, headers=auth()).status_code == 200


@pytest.mark.parametrize("reply,expected", [
    (httpx.Response(200, json=[]), 404),  # hidden by RLS
    (httpx.Response(400, json={"code": "P0001", "message": "secret detail"}), 409),
    (httpx.Response(500, json={"message": "secret detail"}), 502)])
def test_database_errors(reply, expected):
    state.update(role="authority", reply=reply)
    r = api.patch(f"/api/v1/reports/{ID}/status", json={"status": "Resolved"}, headers=auth())
    assert r.status_code == expected and "secret" not in r.text


def test_rate_limit():
    codes = [api.get("/health").status_code for _ in range(121)]
    assert codes[-2:] == [200, 429]
