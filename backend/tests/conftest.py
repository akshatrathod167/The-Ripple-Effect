import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import Base, get_db
from app.main import app

TEST_DB_URL = "sqlite:///./test_rippleops.db"

engine = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="session")
def db_engine():
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)

@pytest.fixture(scope="function")
def db(db_engine):
    connection = db_engine.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)
    yield session
    session.close()
    transaction.rollback()
    connection.close()

@pytest.fixture(scope="function")
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

# ── Helper factories ───────────────────────────────────────────────────────
def register_and_login(client, email, password="TestPass123!", full_name="Test User"):
    client.post("/api/auth/register", json={"email": email, "full_name": full_name, "password": password})
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    return r.json()["access_token"]

def promote_role(db, email, role):
    from app.models.user import User
    user = db.query(User).filter(User.email == email).first()
    user.role = role
    db.commit()
    db.refresh(user)
    return user

@pytest.fixture
def manager_token(client, db):
    from app.models.user import UserRole
    token = register_and_login(client, "manager@test.com", full_name="Manager User")
    promote_role(db, "manager@test.com", UserRole.manager)
    # Re-login to get token with updated role encoded in JWT claims
    r = client.post("/api/auth/login", json={"email": "manager@test.com", "password": "TestPass123!"})
    return r.json()["access_token"]

@pytest.fixture
def leader_token(client, db):
    from app.models.user import UserRole
    token = register_and_login(client, "leader@test.com", full_name="Leader User")
    promote_role(db, "leader@test.com", UserRole.team_leader)
    r = client.post("/api/auth/login", json={"email": "leader@test.com", "password": "TestPass123!"})
    return r.json()["access_token"]

@pytest.fixture
def employee_token(client, db):
    token = register_and_login(client, "employee@test.com", full_name="Employee User")
    return token
