import pytest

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
    from app.models.user import User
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
    from app.models.user import User
    from app.models.notification import Notification, NotificationType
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
