from uuid import UUID

from fastapi import APIRouter, Depends, Query

from ...core.dependencies import current_user, require
from ...schemas import NoteIn, ReportIn, Status, StatusIn

router = APIRouter(prefix="/reports", tags=["reports"])
staff = require("authority", "admin")


@router.post("", status_code=201)
def create(body: ReportIn, user=Depends(require("citizen"))):
    return {"data": user[1].one("POST", "reports", json=body.model_dump())}


@router.get("")
def index(status: Status | None = None, district: str | None = None, q: str | None = Query(None, max_length=100),
          page: int = Query(1, ge=1, le=10000), size: int = Query(20, ge=1, le=100), user=Depends(current_user)):
    params = {"order": "created_at.desc,id", "limit": size, "offset": (page - 1) * size}
    if status:
        params["status"] = f"eq.{status}"
    if district:
        params["district"] = f"eq.{district}"
    if q:
        params["title"] = f"ilike.*{q}*"
    rows, total = user[1].call("GET", "reports", params)
    return {"data": rows, "meta": {"page": page, "size": size, "total": total}}


@router.get("/{id}")
def show(id: UUID, user=Depends(current_user)):
    return {"data": user[1].one("GET", "reports", {"id": f"eq.{id}"})}


@router.get("/{id}/history")
def history(id: UUID, user=Depends(current_user)):
    show(id, user)
    rows, _ = user[1].call("GET", "report_status_history", {"report_id": f"eq.{id}", "order": "created_at"})
    return {"data": rows}


@router.patch("/{id}/status")
def set_status(id: UUID, body: StatusIn, user=Depends(staff)):
    return {"data": user[1].one("PATCH", "reports", {"id": f"eq.{id}"}, body.model_dump())}


@router.post("/{id}/notes")
def add_note(id: UUID, body: NoteIn, user=Depends(staff)):
    return {"data": user[1].one("PATCH", "reports", {"id": f"eq.{id}"}, {"authority_note": body.note})}
