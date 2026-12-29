from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query

from ...core.dependencies import current_user, paged, require
from ...schemas import CenterIn, CenterPatch, ReviewIn

router = APIRouter(prefix="/centers", tags=["centers"])
admin, citizen = require("admin"), require("citizen")
Page, Size = Query(1, ge=1, le=10000), Query(20, ge=1, le=100)


@router.get("")
def index(district: str | None = None, q: str | None = Query(None, max_length=100),
          status: str = Query("Verified", pattern="^(Verified|Pending|Rejected)$"),
          page: int = Page, size: int = Size, user=Depends(current_user)):
    params = {"status": f"eq.{status}"}
    if district:
        params["district"] = f"eq.{district}"
    if q:
        params["name"] = f"ilike.*{q}*"
    return paged(user[1], "relief_centers", params, page, size)


@router.post("", status_code=201)
def create(body: CenterIn, user=Depends(admin)):
    return {"data": user[1].one("POST", "relief_centers", json=body.model_dump())}


@router.post("/submissions", status_code=201)
def submit(body: CenterIn, user=Depends(citizen)):
    return {"data": user[1].one("POST", "center_submissions", json=body.model_dump())}


@router.get("/submissions")
def submissions(page: int = Page, size: int = Size, user=Depends(require("citizen", "admin"))):
    return paged(user[1], "center_submissions", {}, page, size)


@router.patch("/submissions/{id}")
def review(id: UUID, body: ReviewIn, user=Depends(admin)):
    return {"data": user[1].one("PATCH", "center_submissions", {"id": f"eq.{id}"}, body.model_dump())}


@router.get("/{id}")
def show(id: UUID, user=Depends(current_user)):
    return {"data": user[1].one("GET", "relief_centers", {"id": f"eq.{id}"})}


@router.patch("/{id}")
def update(id: UUID, body: CenterPatch, user=Depends(admin)):
    changes = body.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(422, "Nothing to update.")
    return {"data": user[1].one("PATCH", "relief_centers", {"id": f"eq.{id}"}, changes)}


@router.delete("/{id}")
def delete(id: UUID, user=Depends(admin)):
    return {"data": user[1].one("DELETE", "relief_centers", {"id": f"eq.{id}"})}
