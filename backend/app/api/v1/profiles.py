from fastapi import APIRouter, Depends, HTTPException

from ...core.dependencies import current_user
from ...schemas import ProfileIn

router = APIRouter(tags=["profiles"])


@router.get("/auth/me")
@router.get("/profiles/me")
def me(user=Depends(current_user)):
    return {"data": user[0]}


@router.patch("/profiles/me")
def update(body: ProfileIn, user=Depends(current_user)):
    changes = body.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(422, "Nothing to update.")
    profile, db = user
    return {"data": db.one("PATCH", "profiles", {"id": f"eq.{profile['id']}"}, changes)}
