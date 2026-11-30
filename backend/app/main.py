from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.routers import (auth, users, departments, teams, projects,
                         work, tasks, decisions, impact, meetings,
                         notifications, reports, audit)

app = FastAPI(
    title="RippleOps API",
    description="Enterprise Work Management and Decision-Impact Platform — INNOVEDAM 2026 PS-02",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in [auth, users, departments, teams, projects, work,
               tasks, decisions, impact, meetings, notifications, reports, audit]:
    app.include_router(router.router)

@app.get("/", tags=["Health"])
def health():
    return {"status": "ok", "app": "RippleOps API", "version": "1.0.0"}

@app.get("/api/health", tags=["Health"])
def api_health():
    return {"status": "ok"}
