from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database import Base, engine, SessionLocal
import app.models  # noqa: F401
from app.routers import (auth, users, departments, teams, projects,
                         work, tasks, decisions, impact, meetings,
                         notifications, reports, audit)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database schema exists on startup
    try:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            from app.models.user import User
            from app.core.security import hash_password
            if db.query(User).count() == 0:
                demo_users = [
                    User(
                        email="manager@rippleops.demo",
                        password_hash=hash_password("Manager@123"),
                        full_name="Aarav Mehta",
                        role="manager",
                        is_active=True,
                        is_verified=True,
                    ),
                    User(
                        email="leader@rippleops.demo",
                        password_hash=hash_password("Leader@123"),
                        full_name="Priya Nair",
                        role="team_leader",
                        is_active=True,
                        is_verified=True,
                    ),
                    User(
                        email="employee@rippleops.demo",
                        password_hash=hash_password("Employee@123"),
                        full_name="Rohan Kapoor",
                        role="employee",
                        is_active=True,
                        is_verified=True,
                    ),
                ]
                db.add_all(demo_users)
                db.commit()
                print("Default demo users successfully created on startup.")
        except Exception as e:
            print(f"Startup user seeding error: {e}")
            db.rollback()
        finally:
            db.close()
    except Exception as e:
        print(f"Startup database schema creation error: {e}")
    yield

app = FastAPI(
    title="RippleOps API",
    description="Enterprise Work Management and Decision-Impact Platform — INNOVEDAM 2026 PS-02",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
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

