import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException

from ...core.dependencies import current_user, require
from ...schemas import QaIn, QaPatch, Question

router = APIRouter(prefix="/chatbot", tags=["chatbot"])
admin = require("admin")
STOP = {"what", "where", "which", "when", "does", "have", "there", "with", "this", "that", "from", "about"}
FALLBACK = ("I do not have verified information on that. Check the relief center directory or "
            "submit a report. If you are in immediate danger, call 999.")


def words(text):
    return [w for w in re.split(r"[^\w\u0980-\u09FF]+", text.lower()) if w]


def best_answer(message, entries):
    asked = f" {' '.join(words(message))} "
    best, best_score = None, 1  # one shared word is not a match
    for e in entries:
        keywords = {" ".join(words(k)) for k in e["keyword"].split(",")} - {""}
        score = 3 * sum(f" {k} " in asked for k in keywords)
        score += sum(f" {w} " in asked for w in set(words(e["question"])) - STOP if len(w) > 3)
        if score > best_score:
            best, best_score = e["answer"], score
    return best


@router.post("/ask")
def ask(body: Question, user=Depends(current_user)):
    db, asked = user[1], f" {' '.join(words(body.message))} "
    # Center questions that name a district are answered from the live directory, not stored text.
    if {"center", "centers", "shelter", "shelters"} & set(asked.split()):
        centers, _ = db.call("GET", "relief_centers", {"status": "eq.Verified"})
        found = [c for c in centers if f" {' '.join(words(c['district']))} " in asked]
        if found:
            listed = "; ".join(f"{c['name']} ({c['org']}, {c['address']})" for c in found[:5])
            return {"data": {"reply": f"Verified relief centers: {listed}."}}
    entries, _ = db.call("GET", "qa_entries", {"status": "eq.Active"})
    return {"data": {"reply": best_answer(body.message, entries) or FALLBACK}}


@router.get("/entries")
def entries(user=Depends(current_user)):
    rows, _ = user[1].call("GET", "qa_entries", {"order": "updated_at.desc"})
    return {"data": rows}


@router.post("/entries", status_code=201)
def create(body: QaIn, user=Depends(admin)):
    return {"data": user[1].one("POST", "qa_entries", json=body.model_dump())}


@router.patch("/entries/{id}")
def update(id: UUID, body: QaPatch, user=Depends(admin)):
    changes = body.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(422, "Nothing to update.")
    return {"data": user[1].one("PATCH", "qa_entries", {"id": f"eq.{id}"}, changes)}


@router.delete("/entries/{id}")
def delete(id: UUID, user=Depends(admin)):
    return {"data": user[1].one("DELETE", "qa_entries", {"id": f"eq.{id}"})}
