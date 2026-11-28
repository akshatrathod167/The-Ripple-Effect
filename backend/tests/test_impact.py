import pytest

def test_basic_impact_analysis(client, manager_token, db):
    from app.models.dependency import Dependency, DependencyType
    # Seed some dependency nodes
    db.add(Dependency(source_id=1, target_id=2, dep_type=DependencyType.task_task,
                      source_node="NodeA", target_node="NodeB"))
    db.add(Dependency(source_id=2, target_id=3, dep_type=DependencyType.task_task,
                      source_node="NodeB", target_node="NodeC"))
    db.commit()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/impact/analyze", json={"source_node": "NodeA", "max_depth": 5}, headers=headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total_impacted"] >= 2
    nodes = [i["node"] for i in data["impacts"]]
    assert "NodeB" in nodes
    assert "NodeC" in nodes

def test_direct_vs_indirect_impact(client, manager_token, db):
    from app.models.dependency import Dependency, DependencyType
    db.add(Dependency(source_id=10, target_id=11, dep_type=DependencyType.task_task,
                      source_node="Root", target_node="Direct"))
    db.add(Dependency(source_id=11, target_id=12, dep_type=DependencyType.task_task,
                      source_node="Direct", target_node="Indirect"))
    db.commit()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/impact/analyze", json={"source_node": "Root", "max_depth": 5}, headers=headers)
    data = r.json()
    levels = {i["node"]: i["impact_level"] for i in data["impacts"]}
    assert levels.get("Direct") == "direct"
    assert levels.get("Indirect") == "indirect"

def test_cycle_safe_traversal(client, manager_token, db):
    from app.models.dependency import Dependency, DependencyType
    db.add(Dependency(source_id=20, target_id=21, dep_type=DependencyType.task_task, source_node="CycleA", target_node="CycleB"))
    db.add(Dependency(source_id=21, target_id=22, dep_type=DependencyType.task_task, source_node="CycleB", target_node="CycleC"))
    db.add(Dependency(source_id=22, target_id=20, dep_type=DependencyType.task_task, source_node="CycleC", target_node="CycleA"))
    db.commit()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/impact/analyze", json={"source_node": "CycleA", "max_depth": 10}, headers=headers)
    assert r.status_code == 200  # Must not crash or loop forever
    assert r.json()["cycles_detected"] == True

def test_confidential_node_excluded_from_deep_traversal(client, manager_token, db):
    from app.models.dependency import Dependency, DependencyType
    db.add(Dependency(source_id=30, target_id=31, dep_type=DependencyType.task_task,
                      source_node="Pub", target_node="Conf", is_confidential="yes"))
    db.add(Dependency(source_id=31, target_id=32, dep_type=DependencyType.task_task,
                      source_node="Conf", target_node="Hidden"))
    db.commit()
    headers = {"Authorization": f"Bearer {manager_token}"}
    r = client.post("/api/impact/analyze", json={"source_node": "Pub", "max_depth": 5}, headers=headers)
    data = r.json()
    nodes = [i["node"] for i in data["impacts"]]
    # "Conf" appears (directly reachable) but "Hidden" should not (behind confidential)
    assert "Conf" in nodes
    assert "Hidden" not in nodes
