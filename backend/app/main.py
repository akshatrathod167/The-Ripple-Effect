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
            from app.models.user import User, UserRole
            from app.core.security import hash_password

            demo_accounts = [
                ("manager@rippleops.demo", "Manager@123", "Aarav Mehta", UserRole.manager),
                ("leader@rippleops.demo", "Leader@123", "Priya Nair", UserRole.team_leader),
                ("employee@rippleops.demo", "Employee@123", "Rohan Kapoor", UserRole.employee),
            ]

            for email, pwd, name, role in demo_accounts:
                existing = db.query(User).filter(User.email == email).first()
                if not existing:
                    u = User(
                        email=email,
                        hashed_password=hash_password(pwd),
                        full_name=name,
                        role=role,
                        is_active=True,
                        is_verified=True,
                    )
                    db.add(u)
                else:
                    existing.hashed_password = hash_password(pwd)
                    existing.role = role
                    existing.is_active = True
                    existing.is_verified = True

            db.commit()
            print("Default demo users successfully verified and seeded on startup.")

            from app.models.work import WorkAssignment
            if db.query(WorkAssignment).count() == 0:
                try:
                    from scripts.seed_ps02_data import seed
                    seed(db)
                    print("PS-02 full dataset successfully seeded on startup.")
                except Exception as seed_err:
                    print(f"PS-02 seed on startup notice: {seed_err}")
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

