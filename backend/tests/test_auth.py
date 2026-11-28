import pytest

def test_register_success(client):
    r = client.post("/api/auth/register", json={
        "email": "new@test.com", "full_name": "New User", "password": "StrongPass1!"
    })
    assert r.status_code == 201
    assert "user_id" in r.json()

def test_register_duplicate(client):
    client.post("/api/auth/register", json={"email": "dup@test.com", "full_name": "A", "password": "P@ss1234"})
    r = client.post("/api/auth/register", json={"email": "dup@test.com", "full_name": "B", "password": "P@ss1234"})
    assert r.status_code == 400

def test_login_success(client):
    client.post("/api/auth/register", json={"email": "login@test.com", "full_name": "X", "password": "P@ss1234"})
    r = client.post("/api/auth/login", json={"email": "login@test.com", "password": "P@ss1234"})
    assert r.status_code == 200
    assert "access_token" in r.json()

def test_login_wrong_password(client):
    client.post("/api/auth/register", json={"email": "wp@test.com", "full_name": "X", "password": "P@ss1234"})
    r = client.post("/api/auth/login", json={"email": "wp@test.com", "password": "wrong"})
    assert r.status_code == 401

def test_token_refresh(client):
    client.post("/api/auth/register", json={"email": "ref@test.com", "full_name": "R", "password": "P@ss1234"})
    login = client.post("/api/auth/login", json={"email": "ref@test.com", "password": "P@ss1234"}).json()
    r = client.post("/api/auth/refresh", json={"refresh_token": login["refresh_token"]})
    assert r.status_code == 200
    assert "access_token" in r.json()

def test_logout(client):
    r = client.post("/api/auth/logout")
    assert r.status_code == 200

def test_password_reset_flow(client):
    client.post("/api/auth/register", json={"email": "reset@test.com", "full_name": "R", "password": "P@ss1234"})
    r = client.post("/api/auth/password-reset/request", json={"email": "reset@test.com"})
    assert r.status_code == 200
    token = r.json().get("debug_token")
    assert token
    r2 = client.post("/api/auth/password-reset/confirm", json={"token": token, "new_password": "NewP@ss9876"})
    assert r2.status_code == 200
    # Login with new password
    r3 = client.post("/api/auth/login", json={"email": "reset@test.com", "password": "NewP@ss9876"})
    assert r3.status_code == 200

def test_new_user_role_is_employee(client, db):
    from app.models.user import User, UserRole
    client.post("/api/auth/register", json={"email": "emp2@test.com", "full_name": "E", "password": "P@ss1234"})
    u = db.query(User).filter(User.email == "emp2@test.com").first()
    assert u.role == UserRole.employee, "New users must always be assigned employee role"
