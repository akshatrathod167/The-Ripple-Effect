import pytest
from app.models.user import User, UserRole
from app.models.notification import Notification, NotificationType
from app.models.audit import AuditLog
from tests.conftest import register_and_login, promote_role

def _create_project(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/projects/", json={"title": "WP", "department_ids": [], "leader_ids": []}, headers=headers)
    return r.json()["id"]

def test_create_and_publish_work(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    pid = _create_project(client, manager_token)
    work = client.post("/api/work/", json={"project_id": pid, "title": "Design spec"}, headers=headers).json()
    assert work["status"] == "draft"
    r = client.post(f"/api/work/{work['id']}/publish", headers=headers)
    assert r.status_code == 200
    assert r.json()["status"] == "published"

def test_leader_accept_work(client, manager_token, leader_token, db):
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    headers_l = {"Authorization": f"Bearer {leader_token}"}
    leader = db.query(User).filter(User.email == "leader@test.com").first()
    pid = _create_project(client, manager_token)
    work = client.post("/api/work/", json={
        "project_id": pid, "title": "Build API", "assigned_to_leader_id": leader.id
    }, headers=headers_m).json()
    client.post(f"/api/work/{work['id']}/publish", headers=headers_m)
    r = client.patch(f"/api/work/{work['id']}/status", json={"status": "accepted"}, headers=headers_l)
    assert r.status_code == 200
    assert r.json()["status"] == "accepted"

def test_deadline_change_notification(client, manager_token, leader_token, db):
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    leader = db.query(User).filter(User.email == "leader@test.com").first()
    pid = _create_project(client, manager_token)
    work = client.post("/api/work/", json={
        "project_id": pid, "title": "Report", "assigned_to_leader_id": leader.id, "deadline": "2026-12-01"
    }, headers=headers_m).json()
    client.patch(f"/api/work/{work['id']}", json={"deadline": "2027-01-15"}, headers=headers_m)
    notifs = db.query(Notification).filter(
        Notification.user_id == leader.id,
        Notification.type == NotificationType.deadline_changed
    ).all()
    assert len(notifs) >= 1

def test_reassignment_notification_and_audit(client, manager_token, leader_token, db):
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    leader1 = db.query(User).filter(User.email == "leader@test.com").first()

    # Create Leader 2
    register_and_login(client, "leader2@test.com", full_name="Leader Two")
    leader2 = promote_role(db, "leader2@test.com", UserRole.team_leader)

    pid = _create_project(client, manager_token)
    work = client.post("/api/work/", json={
        "project_id": pid, "title": "Security Audit", "assigned_to_leader_id": leader1.id
    }, headers=headers_m).json()

    # Reassign to Leader 2
    r = client.patch(f"/api/work/{work['id']}", json={"assigned_to_leader_id": leader2.id}, headers=headers_m)
    assert r.status_code == 200
    assert r.json()["assigned_to_leader_id"] == leader2.id

    # Verify Leader 2 received a notification
    notifs = db.query(Notification).filter(
        Notification.user_id == leader2.id,
        Notification.type == NotificationType.work_assigned
    ).all()
    assert len(notifs) >= 1
    assert "Security Audit" in notifs[0].message

    # Verify audit log recorded reassignment
    audit = db.query(AuditLog).filter(
        AuditLog.entity_type == "WorkAssignment",
        AuditLog.entity_id == work["id"],
        AuditLog.action == "reassign_work"
    ).first()
    assert audit is not None
    assert audit.changes["new_leader_id"] == leader2.id

def test_team_leader_visibility_isolation(client, manager_token, leader_token, db):
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    headers_l1 = {"Authorization": f"Bearer {leader_token}"}
    leader1 = db.query(User).filter(User.email == "leader@test.com").first()

    # Create Leader 2
    register_and_login(client, "leader2b@test.com", full_name="Leader Two B")
    leader2 = promote_role(db, "leader2b@test.com", UserRole.team_leader)
    leader2_token = client.post("/api/auth/login", json={"email": "leader2b@test.com", "password": "TestPass123!"}).json()["access_token"]
    headers_l2 = {"Authorization": f"Bearer {leader2_token}"}

    pid = _create_project(client, manager_token)
    # Work for Leader 1
    work1 = client.post("/api/work/", json={
        "project_id": pid, "title": "Leader 1 Work", "assigned_to_leader_id": leader1.id
    }, headers=headers_m).json()

    # Work for Leader 2
    work2 = client.post("/api/work/", json={
        "project_id": pid, "title": "Leader 2 Work", "assigned_to_leader_id": leader2.id
    }, headers=headers_m).json()

    # Leader 1 list
    l1_list = client.get("/api/work/", headers=headers_l1).json()
    l1_ids = [w["id"] for w in l1_list]
    assert work1["id"] in l1_ids
    assert work2["id"] not in l1_ids

    # Leader 2 list
    l2_list = client.get("/api/work/", headers=headers_l2).json()
    l2_ids = [w["id"] for w in l2_list]
    assert work2["id"] in l2_ids
    assert work1["id"] not in l2_ids

def test_unauthorized_access(client, manager_token, leader_token, employee_token, db):
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    headers_l1 = {"Authorization": f"Bearer {leader_token}"}
    headers_e = {"Authorization": f"Bearer {employee_token}"}
    leader1 = db.query(User).filter(User.email == "leader@test.com").first()

    # Create Leader 2
    register_and_login(client, "leader2c@test.com", full_name="Leader Two C")
    leader2 = promote_role(db, "leader2c@test.com", UserRole.team_leader)
    leader2_token = client.post("/api/auth/login", json={"email": "leader2c@test.com", "password": "TestPass123!"}).json()["access_token"]
    headers_l2 = {"Authorization": f"Bearer {leader2_token}"}

    pid = _create_project(client, manager_token)
    work = client.post("/api/work/", json={
        "project_id": pid, "title": "Private Work", "assigned_to_leader_id": leader1.id
    }, headers=headers_m).json()

    # Leader 1 can view work
    r = client.get(f"/api/work/{work['id']}", headers=headers_l1)
    assert r.status_code == 200

    # Leader 2 cannot view work assigned to Leader 1
    r = client.get(f"/api/work/{work['id']}", headers=headers_l2)
    assert r.status_code == 403

    # Leader 2 cannot update status of work assigned to Leader 1
    r = client.patch(f"/api/work/{work['id']}/status", json={"status": "accepted"}, headers=headers_l2)
    assert r.status_code == 403

    # Employee cannot view work when unassigned to any tasks
    r = client.get(f"/api/work/{work['id']}", headers=headers_e)
    assert r.status_code == 403

    # Non-manager cannot create work
    r = client.post("/api/work/", json={"project_id": pid, "title": "Sneak"}, headers=headers_l1)
    assert r.status_code == 403

    # Non-manager cannot publish work
    r = client.post(f"/api/work/{work['id']}/publish", headers=headers_l1)
    assert r.status_code == 403

    # Non-manager cannot edit work
    r = client.patch(f"/api/work/{work['id']}", json={"title": "Hacked"}, headers=headers_l1)
    assert r.status_code == 403
