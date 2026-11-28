import pytest

def test_notifications_list(client, employee_token):
    headers = {"Authorization": f"Bearer {employee_token}"}
    r = client.get("/api/notifications/", headers=headers)
    assert r.status_code == 200

def test_mark_notification_read(client, manager_token, leader_token, db):
    from app.models.user import User
    from app.models.notification import Notification, NotificationType
    leader = db.query(User).filter(User.email == "leader@test.com").first()
    n = Notification(user_id=leader.id, type=NotificationType.work_assigned, title="Test", message="Hello")
    db.add(n)
    db.commit()
    headers = {"Authorization": f"Bearer {leader_token}"}
    r = client.post(f"/api/notifications/{n.id}/read", headers=headers)
    assert r.status_code == 200
    db.refresh(n)
    assert n.is_read == True
