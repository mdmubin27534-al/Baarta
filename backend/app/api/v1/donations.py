from fastapi import APIRouter, Depends, Query

from ...core.dependencies import paged, require
from ...schemas import DonationIn

# Pledges only: no money changes hands here.
router = APIRouter(prefix="/donations", tags=["donations"])


@router.post("", status_code=201)
def pledge(body: DonationIn, user=Depends(require("citizen"))):
    return {"data": user[1].one("POST", "donations", json=body.model_dump(mode="json"))}


@router.get("/my")
def mine(page: int = Query(1, ge=1, le=10000), size: int = Query(20, ge=1, le=100), user=Depends(require("citizen"))):
    return paged(user[1], "donations", {"donor_id": f"eq.{user[0]['id']}"}, page, size)
