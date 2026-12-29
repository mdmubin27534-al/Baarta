import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from .api.v1 import attachments, centers, chatbot, donations, profiles, reports, staff
from .core import config

app = FastAPI(title="Baarta API", docs_url=None if config.PRODUCTION else "/docs")
hits: dict[str, list[float]] = {}


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    # shortcut: in-memory, per process; use a shared store when running several workers
    now, ip = time.monotonic(), request.client.host if request.client else "?"
    recent = [t for t in hits.get(ip, []) if now - t < 60]
    if len(recent) >= 120:
        return JSONResponse({"error": {"message": "Too many requests."}}, 429)
    if len(hits) > 10000:
        hits.clear()
    hits[ip] = recent + [now]
    return await call_next(request)


# added last so it is outermost and 429s carry CORS headers
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Authorization", "Content-Type"])


@app.exception_handler(HTTPException)
def http_error(_, e):
    return JSONResponse({"error": {"message": e.detail}}, e.status_code)


@app.get("/health")
def health():
    return {"status": "ok"}


for r in (profiles.router, reports.router, centers.router, donations.router, chatbot.router, staff.router, attachments.router):
    app.include_router(r, prefix="/api/v1")
