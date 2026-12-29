import httpx

from app.api.v1.chatbot import best_answer
from app.core import dependencies
from app.tests.test_api import api, auth, setup  # noqa: F401


def test_bad_pledges_rejected():
    for body in ({}, {"water": -1}, {"water": 1.5}, {"water": 1, "total_bdt": 0}):
        assert api.post("/api/v1/donations", json=body, headers=auth()).status_code == 422


def test_matching_uses_whole_words():
    entries = [{"question": "Evacuation roads", "keyword": "road", "answer": "A"}]
    assert best_answer("is the road open", entries) == "A"
    assert best_answer("broadband is down", entries) is None


def test_upload_checks_content_and_cleans_up():
    url = "/api/v1/reports/00000000-0000-0000-0000-000000000001/attachments"
    calls = []

    def fake(req):
        calls.append((req.method, req.url.path))
        if req.url.path.endswith("/profiles"):
            return httpx.Response(200, json=[{"id": "u", "role": "citizen", "is_active": True}])
        if req.url.path.endswith("/report_attachments"):
            return httpx.Response(200, json=[]) if req.method == "GET" else httpx.Response(500, json={})
        return httpx.Response(200, json=[{"id": "r"}])

    dependencies.http = httpx.Client(transport=httpx.MockTransport(fake))
    send = lambda data: api.post(url, files={"file": ("a.png", data, "image/png")}, headers=auth()).status_code
    assert send(b"<script>") == 415
    assert send(b"\x89PNG\r\n\x1a\n" + b"0" * 5_242_880) == 413
    assert send(b"\x89PNG\r\n\x1a\nok") == 502
    assert calls[-1][0] == "DELETE" and "/storage/v1/object/" in calls[-1][1]
