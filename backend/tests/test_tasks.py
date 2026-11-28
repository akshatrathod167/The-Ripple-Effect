import pytest

def _setup(client, manager_token, leader_token, db):
    from app.models.user import User
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    headers_l = {"Authorization": f"Bearer {leader_token}"}
    leader = db.query(User).filter(User.email == "leader@test.com").first()
    pid = client.post("/api/projects/", json={"title": "TP", "department_ids": [], "leader_ids": []}, headers=headers_m).json()["id"]
    work = client.post("/api/work/", json={"project_id": pid, "title": "Work", "assigned_to_leader_id": leader.id}, headers=headers_m).json()
    client.post(f"/api/work/{work['id']}/publish", headers=headers_m)
    return work["id"], leader, headers_l, headers_m

def test_create_task_multiple_assignees(client, manager_token, leader_token, employee_token, db):
    from app.models.user import User
    work_id, leader, headers_l, headers_m = _setup(client, manager_token, leader_token, db)
    emp = db.query(User).filter(User.email == "employee@test.com").first()
    r = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Multi-assignee task",
        "assignee_ids": [emp.id, leader.id]
    }, headers=headers_l)
    assert r.status_code == 201
    task_id = r.json()["id"]
    # Both should have been notified
    from app.models.notification import Notification, NotificationType
    notifs = db.query(Notification).filter(
        Notification.type == NotificationType.task_assigned,
        Notification.user_id.in_([emp.id, leader.id])
    ).all()
    assert len(notifs) >= 2

def test_employee_progress_update(client, manager_token, leader_token, employee_token, db):
    from app.models.user import User
    work_id, leader, headers_l, headers_m = _setup(client, manager_token, leader_token, db)
    emp = db.query(User).filter(User.email == "employee@test.com").first()
    task = client.post("/api/tasks/", json={
        "work_assignment_id": work_id, "title": "Task", "assignee_ids": [emp.id]
    }, headers=headers_l).json()
    headers_e = {"Authorization": f"Bearer {employee_token}"}
    r = client.patch(f"/api/tasks/{task['id']}/progress", json={"progress_pct": 50}, headers=headers_e)
    assert r.status_code == 200
    assert r.json()["progress_pct"] == 50

def test_task_submit_and_review(client, manager_token, leader_token, employee_token, db):
    from app.models.user import User
    work_id, leader, headers_l, headers_m = _setup(client, manager_token, leader_token, db)
    emp = db.query(User).filter(User.email == "employee@test.com").first()
    task = client.post("/api/tasks/", json={
        "work_assignment_id": work_id, "title": "Review Task", "assignee_ids": [emp.id]
    }, headers=headers_l).json()
    headers_e = {"Authorization": f"Bearer {employee_token}"}
    client.post(f"/api/tasks/{task['id']}/submit", json={"submission_note": "Done!"}, headers=headers_e)
    r = client.post(f"/api/tasks/{task['id']}/review", json={"approved": True, "review_note": "LGTM"}, headers=headers_l)
    assert r.status_code == 200
    assert r.json()["status"] == "completed"
