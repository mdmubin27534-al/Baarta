from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, UploadFile

from ...core import config, dependencies
from ...core.dependencies import current_user, require

router = APIRouter(prefix="/reports", tags=["attachments"])
BUCKET, MAX = "report-attachments", 5 * 1024 * 1024


def sniff(data: bytes):
    """Type from file content; the name and declared type are not trusted."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg", "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png", "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp", "webp"
    raise HTTPException(415, "Only JPEG, PNG or WebP images are allowed.")


def storage(db, method, path, **kw):
    headers = {k: db.headers[k] for k in ("apikey", "Authorization")} | kw.pop("headers", {})
    try:
        r = dependencies.http.request(method, f"{config.SUPABASE_URL}/storage/v1/{path}", headers=headers, **kw)
    except httpx.HTTPError:
        raise HTTPException(503, "Storage unavailable.")
    if not r.is_success:
        raise HTTPException(502, "Storage request failed.")
    return r.json()


@router.post("/{id}/attachments", status_code=201)
def upload(id: UUID, file: UploadFile, user=Depends(require("citizen"))):
    profile, db = user
    db.one("GET", "reports", {"id": f"eq.{id}", "reporter_id": f"eq.{profile['id']}"})
    if len(db.call("GET", "report_attachments", {"report_id": f"eq.{id}"})[0]) >= 5:
        raise HTTPException(409, "A report can have at most 5 images.")
    data = file.file.read(MAX + 1)
    if len(data) > MAX:
        raise HTTPException(413, "Image must be 5 MB or smaller.")
    mime, ext = sniff(data)
    path = f"{id}/{uuid4()}.{ext}"
    storage(db, "POST", f"object/{BUCKET}/{path}", content=data, headers={"Content-Type": mime})
    try:
        return {"data": db.one("POST", "report_attachments",
                               json={"report_id": str(id), "path": path, "mime_type": mime, "size_bytes": len(data)})}
    except HTTPException:
        storage(db, "DELETE", f"object/{BUCKET}/{path}")  # no orphaned file
        raise


@router.get("/{id}/attachments")
def attachments(id: UUID, user=Depends(current_user)):
    db = user[1]
    db.one("GET", "reports", {"id": f"eq.{id}"})
    rows, _ = db.call("GET", "report_attachments", {"report_id": f"eq.{id}"})
    for row in rows:
        signed = storage(db, "POST", f"object/sign/{BUCKET}/{row['path']}", json={"expiresIn": 300})
        row["url"] = f"{config.SUPABASE_URL}/storage/v1{signed['signedURL']}"
    return {"data": rows}
