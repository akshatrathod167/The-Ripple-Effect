import pytest

def test_manager_create_project(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/projects/", json={"title": "Project Alpha", "department_ids": [], "leader_ids": []}, headers=headers)
    assert r.status_code == 201
    assert r.json()["title"] == "Project Alpha"

def test_list_projects(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    client.post("/api/projects/", json={"title": "P1", "department_ids": [], "leader_ids": []}, headers=headers)
    r = client.get("/api/projects/", headers=headers)
    assert r.status_code == 200
    assert len(r.json()) >= 1

def test_update_project(client, manager_token):
    headers = {"Authorization": f"Bearer {manager_token}"}
    p = client.post("/api/projects/", json={"title": "Old Title", "department_ids": [], "leader_ids": []}, headers=headers).json()
    r = client.patch(f"/api/projects/{p['id']}", json={"title": "New Title"}, headers=headers)
    assert r.status_code == 200
    assert r.json()["title"] == "New Title"
