import pytest

def test_full_decision_lifecycle(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    # Create
    d = client.post("/api/decisions/", json={"title": "Migrate to cloud"}, headers=headers).json()
    assert d["status"] == "draft"
    # Submit for approval
    r = client.post(f"/api/decisions/{d['id']}/submit", headers=headers)
    assert r.status_code == 200
    # Approve
    r = client.post(f"/api/decisions/{d['id']}/approve", json={"approved": True}, headers=headers)
    assert r.json()["status"] == "approved"
    # Reverse
    r = client.post(f"/api/decisions/{d['id']}/reverse", json={"reversal_reason": "Changed strategy"}, headers=headers)
    assert r.json()["status"] == "reversed"
    assert r.json()["reversal_reason"] == "Changed strategy"

def test_draft_decision_cannot_be_analyzed(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    d = client.post("/api/decisions/", json={"title": "Draft Only"}, headers=headers).json()
    r = client.post(f"/api/impact/decisions/{d['id']}/analyze?source_node=NodeA", headers=headers)
    assert r.status_code == 400

def test_history_preserved_after_reversal(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    d = client.post("/api/decisions/", json={"title": "History Test"}, headers=headers).json()
    client.post(f"/api/decisions/{d['id']}/submit", headers=headers)
    client.post(f"/api/decisions/{d['id']}/approve", json={"approved": True}, headers=headers)
    client.post(f"/api/decisions/{d['id']}/reverse", json={"reversal_reason": "Oops"}, headers=headers)
    # Decision still retrievable with full history
    r = client.get(f"/api/decisions/{d['id']}", headers=headers)
    assert r.json()["reversal_reason"] == "Oops"
    assert r.json()["status"] == "reversed"
