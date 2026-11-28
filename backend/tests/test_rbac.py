import pytest

def test_employee_cannot_access_manager_routes(client, employee_token):
    headers = {"Authorization": f"Bearer {employee_token}"}
    r = client.get("/api/users/", headers=headers)
    assert r.status_code == 403

def test_employee_cannot_create_project(client, employee_token):
    headers = {"Authorization": f"Bearer {employee_token}"}
    r = client.post("/api/projects/", json={"title": "Hack", "department_ids": [], "leader_ids": []}, headers=headers)
    assert r.status_code == 403

def test_leader_cannot_access_manager_only_reports(client, leader_token):
    headers = {"Authorization": f"Bearer {leader_token}"}
    r = client.get("/api/reports/overview", headers=headers)
    assert r.status_code == 403

def test_manager_can_access_all_users(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.get("/api/users/", headers=headers)
    assert r.status_code == 200

def test_unauthenticated_access_denied(client):
    r = client.get("/api/users/")
    assert r.status_code in (401, 403)

def test_manager_can_promote_user(client, manager_token, db):
    from app.models.user import User, UserRole
    client.post("/api/auth/register", json={"email": "promote@test.com", "full_name": "P", "password": "P@ss1234"})
    u = db.query(User).filter(User.email == "promote@test.com").first()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.patch(f"/api/users/{u.id}/role", json={"role": "team_leader"}, headers=headers)
    assert r.status_code == 200
    assert r.json()["role"] == "team_leader"

def test_employee_cannot_promote_themselves(client, employee_token, db):
    from app.models.user import User
    u = db.query(User).filter(User.email == "employee@test.com").first()
    headers = {"Authorization": f"Bearer {employee_token}"}
    r = client.patch(f"/api/users/{u.id}/role", json={"role": "manager"}, headers=headers)
    assert r.status_code == 403

def test_manager_can_create_user_with_role(client, manager_token, db):
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/users/", json={
        "email": "new_emp@test.com",
        "full_name": "New Employee",
        "password": "Password123!",
        "role": "team_leader",
        "is_active": True,
    }, headers=headers)
    assert r.status_code == 201
    data = r.json()
    assert data["email"] == "new_emp@test.com"
    assert data["role"] == "team_leader"
    assert data["full_name"] == "New Employee"

    # Verify newly created user can log in
    login_res = client.post("/api/auth/login", json={"email": "new_emp@test.com", "password": "Password123!"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    me_res = client.get("/api/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["role"] == "team_leader"

def test_employee_cannot_create_user(client, employee_token):
    headers = {"Authorization": f"Bearer {employee_token}"}
    r = client.post("/api/users/", json={
        "email": "intruder@test.com",
        "full_name": "Intruder",
        "password": "Password123!",
        "role": "manager",
    }, headers=headers)
    assert r.status_code == 403

def test_manager_cannot_create_duplicate_user(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    # manager@test.com already exists
    r = client.post("/api/users/", json={
        "email": "manager@test.com",
        "full_name": "Manager Duplicate",
        "password": "Password123!",
        "role": "employee",
    }, headers=headers)
    assert r.status_code == 400
    assert "already exists" in r.json()["detail"].lower()
