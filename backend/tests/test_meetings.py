import pytest

def test_create_meeting_with_participants(client, manager_token, db):
    from app.models.user import User
    client.post("/api/auth/register", json={"email": "meet1@test.com", "full_name": "M1", "password": "P@ss1234"})
    client.post("/api/auth/register", json={"email": "meet2@test.com", "full_name": "M2", "password": "P@ss1234"})
    u1 = db.query(User).filter(User.email == "meet1@test.com").first()
    u2 = db.query(User).filter(User.email == "meet2@test.com").first()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/meetings/", json={
        "title": "Sprint Review",
        "scheduled_at": "2027-01-15T10:00:00Z",
        "duration_minutes": 90,
        "participant_ids": [u1.id, u2.id],
        "team_ids": []
    }, headers=headers)
    assert r.status_code == 201
    mid = r.json()["id"]
    # Check notifications
    from app.models.notification import Notification, NotificationType
    notifs = db.query(Notification).filter(
        Notification.type == NotificationType.meeting_invited,
        Notification.user_id.in_([u1.id, u2.id])
    ).all()
    assert len(notifs) == 2

def test_no_duplicate_participants(client, manager_token, db):
    from app.models.user import User
    client.post("/api/auth/register", json={"email": "dup_p@test.com", "full_name": "D", "password": "P@ss1234"})
    u = db.query(User).filter(User.email == "dup_p@test.com").first()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/meetings/", json={
        "title": "No Dups",
        "scheduled_at": "2027-02-01T09:00:00Z",
        "participant_ids": [u.id, u.id],
        "team_ids": []
    }, headers=headers)
    assert r.status_code == 201
    mid = r.json()["id"]
    from app.models.meeting import MeetingParticipant
    parts = db.query(MeetingParticipant).filter(MeetingParticipant.meeting_id == mid, MeetingParticipant.user_id == u.id).all()
    assert len(parts) == 1  # No duplicates

def test_participant_can_respond(client, manager_token, db):
    from app.models.user import User
    client.post("/api/auth/register", json={"email": "resp@test.com", "full_name": "R", "password": "P@ss1234"})
    u = db.query(User).filter(User.email == "resp@test.com").first()
    resp_token = client.post("/api/auth/login", json={"email": "resp@test.com", "password": "P@ss1234"}).json()["access_token"]
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    headers_r = {"Authorization": f"Bearer {resp_token}"}
    r = client.post("/api/meetings/", json={
        "title": "RSVP Test", "scheduled_at": "2027-03-10T14:00:00Z",
        "participant_ids": [u.id], "team_ids": []
    }, headers=headers_m)
    mid = r.json()["id"]
    r2 = client.post(f"/api/meetings/{mid}/respond", json={"response": "accepted"}, headers=headers_r)
    assert r2.status_code == 200
