import pytest

def test_audit_log_created_on_register(client, db):
    from app.models.audit import AuditLog
    client.post("/api/auth/register", json={"email": "audit@test.com", "full_name": "A", "password": "P@ss1234"})
    logs = db.query(AuditLog).filter(AuditLog.action == "register").all()
    assert len(logs) >= 1

def test_manager_can_view_audit_logs(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.get("/api/audit/", headers=headers)
    assert r.status_code == 200
    assert isinstance(r.json(), list)

def test_non_manager_cannot_view_audit_logs(client, employee_token):
    headers = {"Authorization": f"Bearer {employee_token}"}
    r = client.get("/api/audit/", headers=headers)
    assert r.status_code == 403
