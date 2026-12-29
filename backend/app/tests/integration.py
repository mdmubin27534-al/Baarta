"""Real API + PostgREST + Postgres, with Supabase Auth stubbed. Run through integration.sh."""
import subprocess

import httpx

from app.core import config, dependencies
from app.main import app  # noqa: F401
from app.tests.test_api import api, auth

config.SUPABASE_URL, config.JWT_SECRET = "http://sb.test", "test-secret-that-is-at-least-32-bytes"


def to_postgrest(request):
    request.url = request.url.copy_with(host="127.0.0.1", port=3999, path=request.url.path.removeprefix("/rest/v1"))


dependencies.http = httpx.Client(event_hooks={"request": [to_postgrest]})
CITIZEN, OTHER, AUTHORITY, ADMIN = (auth(sub=f"00000000-0000-0000-0000-00000000000{n}", role="authenticated") for n in range(1, 5))


def call(method, path, who, expect, **body):
    r = api.request(method, "/api/v1" + path, headers=who, **({"json": body} if body else {}))
    assert r.status_code == expect, (method, path, r.status_code, r.text)
    return r.json().get("data")


center = dict(name="Hub", org="NGO", district="Sylhet", address="Road 1")
sub = call("POST", "/centers/submissions", CITIZEN, 201, **center)
assert call("GET", "/centers", CITIZEN, 200) == []
call("PATCH", f"/centers/submissions/{sub['id']}", CITIZEN, 403, status="Verified")
cid = call("PATCH", f"/centers/submissions/{sub['id']}", ADMIN, 200, status="Verified")["center_id"]
call("PATCH", f"/centers/submissions/{sub['id']}", ADMIN, 409, status="Rejected")
assert len(call("GET", "/centers", CITIZEN, 200)) == 1
pledge = call("POST", "/donations", CITIZEN, 201, center_id=cid, water=2, food=1, candles=1)
assert float(pledge["total_bdt"]) == 115 and pledge["center_name"] == "Hub"
assert call("GET", "/donations/my", OTHER, 200) == []
assert "Hub" in call("POST", "/chatbot/ask", CITIZEN, 200, message="shelter in Sylhet?")["reply"]
call("DELETE", f"/centers/{cid}", ADMIN, 200)
assert call("GET", "/donations/my", CITIZEN, 200)[0]["center_name"] == "Hub"
qa = dict(question="How do I donate?", keyword="donate, pledge", answer="Use the Donate page.")
call("POST", "/chatbot/entries", CITIZEN, 403, **qa)
eid = call("POST", "/chatbot/entries", ADMIN, 201, **qa)["id"]
assert call("POST", "/chatbot/ask", CITIZEN, 200, message="I want to donate")["reply"] == qa["answer"]
call("PATCH", f"/chatbot/entries/{eid}", ADMIN, 200, status="Disabled")
assert call("POST", "/chatbot/ask", CITIZEN, 200, message="I want to donate")["reply"] != qa["answer"]
rid = call("POST", "/reports", CITIZEN, 201, category="Rescue needed", title="roof", district="Sylhet", urgent=True)["id"]
call("GET", f"/reports/{rid}", OTHER, 404)
call("PATCH", f"/reports/{rid}/status", AUTHORITY, 200, status="Resolved")
call("PATCH", f"/reports/{rid}/status", AUTHORITY, 409, status="Rescue sent")
assert [h["status"] for h in call("GET", f"/reports/{rid}/history", CITIZEN, 200)] == ["Critical", "Resolved"]
call("POST", "/reports", CITIZEN, 422, category="Road blocked", title="x", district="Narnia")
assert call("GET", "/authority/dashboard", AUTHORITY, 200)["resolved_today"] == 1
assert len(call("GET", "/authority/reports", AUTHORITY, 200)) == 1
call("GET", "/authority/dashboard", CITIZEN, 403)
note = call("GET", "/notifications", AUTHORITY, 200)[0]
call("PATCH", f"/notifications/{note['id']}/read", OTHER, 404)
call("PATCH", f"/notifications/{note['id']}/read", AUTHORITY, 200)
assert call("GET", "/admin/analytics", ADMIN, 200)["donations"]["total_bdt"] == 115
me, other = (f"/admin/users/00000000-0000-0000-0000-00000000000{n}" for n in (4, 2))
call("PATCH", me + "/role", ADMIN, 409, role="citizen")
call("PATCH", other + "/role", ADMIN, 200, role="authority")
call("PUT", other + "/districts", ADMIN, 200, districts=["Feni"])
assert call("GET", other + "/districts", ADMIN, 200) == ["Feni"]
assert call("GET", "/authority/reports", OTHER, 200) == []
call("POST", other + "/status", ADMIN, 200, is_active=False)
call("GET", "/auth/me", OTHER, 403)
assert call("GET", "/admin/audit-logs", ADMIN, 200)
print("INTEGRATION PASSED")
