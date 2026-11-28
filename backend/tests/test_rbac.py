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
