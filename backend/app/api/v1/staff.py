from datetime import datetime, timezone
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query

from ...core import config, dependencies
from ...core.dependencies import current_user, paged, require
from ...schemas import ActiveIn, DistrictsIn, InviteIn, RoleIn, Status
from .reports import index as list_reports

router = APIRouter()
admin, staff = require("admin"), require("authority", "admin")
Page, Size = Query(1, ge=1, le=10000), Query(20, ge=1, le=100)


@router.get("/notifications")
def notifications(page: int = Page, size: int = Size, user=Depends(current_user)):
    return paged(user[1], "notifications", {"user_id": f"eq.{user[0]['id']}"}, page, size)


@router.patch("/notifications/{id}/read")
def read(id: UUID, user=Depends(current_user)):
    now = datetime.now(timezone.utc).isoformat()
    return {"data": user[1].one("PATCH", "notifications", {"id": f"eq.{id}"}, {"read_at": now})}


@router.get("/authority/dashboard")
def dashboard(user=Depends(staff)):
    return {"data": user[1].call("POST", "rpc/report_stats", json={})[0]}


@router.get("/authority/reports")
def authority_reports(status: Status | None = None, district: str | None = None, q: str | None = Query(None, max_length=100),
                      page: int = Page, size: int = Size, user=Depends(staff)):
    return list_reports(status, district, q, page, size, user)


@router.get("/admin/analytics")
def analytics(user=Depends(admin)):
    return {"data": user[1].call("POST", "rpc/analytics", json={})[0]}


@router.get("/admin/users")
def users(role: str | None = Query(None, pattern="^(citizen|authority|admin)$"), page: int = Page, size: int = Size,
          user=Depends(admin)):
    return paged(user[1], "profiles", {"role": f"eq.{role}"} if role else {}, page, size)


@router.get("/admin/audit-logs")
def audit_logs(page: int = Page, size: int = Size, user=Depends(admin)):
    return paged(user[1], "audit_logs", {}, page, size)


def set_user(db, id, **changes):
    row = db.call("POST", "rpc/admin_set_user", json={"target": str(id), **changes})[0]
    if not row or not row.get("id"):
        raise HTTPException(404, "Not found.")
    return {"data": row}


@router.patch("/admin/users/{id}/role")
def role(id: UUID, body: RoleIn, user=Depends(admin)):
    return set_user(user[1], id, new_role=body.role)


@router.post("/admin/users/{id}/status")
def status(id: UUID, body: ActiveIn, user=Depends(admin)):
    return set_user(user[1], id, active=body.is_active)


@router.get("/admin/users/{id}/districts")
def districts(id: UUID, user=Depends(admin)):
    rows, _ = user[1].call("GET", "authority_assignments", {"authority_id": f"eq.{id}"})
    return {"data": [r["district"] for r in rows]}


@router.put("/admin/users/{id}/districts")
def set_districts(id: UUID, body: DistrictsIn, user=Depends(admin)):
    return {"data": user[1].call("POST", "rpc/admin_set_districts", json={"target": str(id), **body.model_dump()})[0]}


@router.post("/admin/users", status_code=201)
def invite(body: InviteIn, user=Depends(admin)):
    if not config.SERVICE_KEY:
        raise HTTPException(503, "Staff invitations are not configured.")
    try:
        r = dependencies.http.post(f"{config.SUPABASE_URL}/auth/v1/invite",
                                   json={"email": body.email, "data": {"full_name": body.full_name}},
                                   headers={"apikey": config.SERVICE_KEY, "Authorization": f"Bearer {config.SERVICE_KEY}"})
    except httpx.HTTPError:
        raise HTTPException(503, "Service temporarily unavailable.")
    if not r.is_success:
        raise HTTPException(409 if r.status_code == 422 else 502, "Invitation failed.")
    # If a later step fails the account stays a citizen; finish it with the role and districts endpoints.
    uid = r.json()["id"]
    result = set_user(user[1], uid, new_role=body.role)
    set_districts(uid, DistrictsIn(districts=body.districts), user)
    return result
