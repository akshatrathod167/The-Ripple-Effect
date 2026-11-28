import pytest
from app.models.user import User, UserRole
from app.models.department import Department
from app.models.team import Team, TeamMember
from app.models.work import WorkAssignment
from app.models.task import Task, TaskAssignee, TaskStatus
from app.models.notification import Notification, NotificationType
from tests.conftest import register_and_login, promote_role

def _setup_teams_and_work(client, manager_token, leader_token, db):
    headers_m = {"Authorization": f"Bearer {manager_token}"}
    headers_l = {"Authorization": f"Bearer {leader_token}"}

    leader = db.query(User).filter(User.email == "leader@test.com").first()
    emp = db.query(User).filter(User.email == "employee@test.com").first()

    dept = db.query(Department).first()
    if not dept:
        dept = Department(name="Engineering")
        db.add(dept)
        db.flush()

    team = db.query(Team).filter(Team.leader_id == leader.id).first()
    if not team:
        team = Team(name="Alpha Team", department_id=dept.id, leader_id=leader.id)
        db.add(team)
        db.flush()

    m = db.query(TeamMember).filter(TeamMember.team_id == team.id, TeamMember.user_id == emp.id).first()
    if not m:
        db.add(TeamMember(team_id=team.id, user_id=emp.id))
        db.commit()

    pid = client.post("/api/projects/", json={"title": "Project Alpha", "department_ids": [dept.id], "leader_ids": [leader.id]}, headers=headers_m).json()["id"]
    work = client.post("/api/work/", json={"project_id": pid, "title": "Deliverable Alpha", "assigned_to_leader_id": leader.id}, headers=headers_m).json()
    client.post(f"/api/work/{work['id']}/publish", headers=headers_m)
    client.patch(f"/api/work/{work['id']}/status", json={"status": "accepted"}, headers=headers_l)

    return work["id"], leader, emp, team, headers_l, headers_m

def test_team_leader_get_my_members(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)
    r = client.get("/api/teams/my-members", headers=headers_l)
    assert r.status_code == 200
    members = r.json()
    assert len(members) >= 1
    emp_ids = [m["id"] for m in members]
    assert emp.id in emp_ids
    member_data = next(m for m in members if m["id"] == emp.id)
    assert member_data["full_name"] == emp.full_name
    assert member_data["email"] == emp.email
    assert "Alpha Team" in member_data["team_name"]
    # Manager and other non-employees should be excluded
    roles = [m["role"] for m in members]
    assert all(r == "employee" for r in roles)

def test_unrelated_employees_isolation(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    # Register Leader B and Employee B in a separate team
    token_l2 = register_and_login(client, "leader2@test.com", full_name="Leader Two")
    promote_role(db, "leader2@test.com", UserRole.team_leader)
    leader2 = db.query(User).filter(User.email == "leader2@test.com").first()
    headers_l2 = {"Authorization": f"Bearer {token_l2}"}

    token_e2 = register_and_login(client, "employee2@test.com", full_name="Employee Two")
    emp2 = db.query(User).filter(User.email == "employee2@test.com").first()

    dept = db.query(Department).first()
    team2 = Team(name="Beta Team", department_id=dept.id, leader_id=leader2.id)
    db.add(team2)
    db.flush()
    db.add(TeamMember(team_id=team2.id, user_id=emp2.id))
    db.commit()

    # Leader 1 should ONLY see Employee 1, NOT Employee 2
    r1 = client.get("/api/teams/my-members", headers=headers_l)
    assert r1.status_code == 200
    ids_1 = [m["id"] for m in r1.json()]
    assert emp.id in ids_1
    assert emp2.id not in ids_1

    # Leader 2 should ONLY see Employee 2, NOT Employee 1
    r2 = client.get("/api/teams/my-members", headers=headers_l2)
    assert r2.status_code == 200
    ids_2 = [m["id"] for m in r2.json()]
    assert emp2.id in ids_2
    assert emp.id not in ids_2

def test_empty_team_members(client, manager_token, db):
    token_empty = register_and_login(client, "empty_leader@test.com", full_name="Empty Leader")
    promote_role(db, "empty_leader@test.com", UserRole.team_leader)
    headers = {"Authorization": f"Bearer {token_empty}"}

    r = client.get("/api/teams/my-members", headers=headers)
    assert r.status_code == 200
    assert r.json() == []

def test_create_task_single_and_multiple_assignees(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp1, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    # Add a second employee to Alpha Team
    register_and_login(client, "alpha_emp2@test.com", full_name="Alpha Emp 2")
    emp2 = db.query(User).filter(User.email == "alpha_emp2@test.com").first()
    db.add(TeamMember(team_id=team.id, user_id=emp2.id))
    db.commit()

    # Create task with multiple assignees
    r = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Build responsive navigation",
        "description": "Implement responsive navigation layout",
        "deadline": "2026-12-15",
        "assignee_ids": [emp1.id, emp2.id],
    }, headers=headers_l)
    assert r.status_code == 201
    task_data = r.json()
    task_id = task_data["id"]

    # Verify separate TaskAssignee records
    assignees = db.query(TaskAssignee).filter(TaskAssignee.task_id == task_id).all()
    assignee_user_ids = {a.user_id for a in assignees}
    assert assignee_user_ids == {emp1.id, emp2.id}

    # Verify each employee received a notification
    notifs_emp1 = db.query(Notification).filter(
        Notification.user_id == emp1.id,
        Notification.type == NotificationType.task_assigned
    ).all()
    assert len(notifs_emp1) >= 1

    notifs_emp2 = db.query(Notification).filter(
        Notification.user_id == emp2.id,
        Notification.type == NotificationType.task_assigned
    ).all()
    assert len(notifs_emp2) >= 1

def test_duplicate_assignments_prevented(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    # Send duplicate IDs in assignee_ids
    r = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Deduplication task",
        "assignee_ids": [emp.id, emp.id, emp.id],
    }, headers=headers_l)
    assert r.status_code == 201
    task_id = r.json()["id"]

    # Only 1 TaskAssignee record should exist
    assignees = db.query(TaskAssignee).filter(TaskAssignee.task_id == task_id, TaskAssignee.user_id == emp.id).all()
    assert len(assignees) == 1

def test_unauthorized_employee_rejected(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    # Register an external user not in any team of this leader
    register_and_login(client, "external@test.com", full_name="External User")
    external_user = db.query(User).filter(User.email == "external@test.com").first()

    r = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Unauthorized attempt",
        "assignee_ids": [external_user.id],
    }, headers=headers_l)
    assert r.status_code == 400
    assert "Unauthorized employee ID" in r.json()["detail"]

def test_unauthorized_work_assignment_rejected(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    token_l2 = register_and_login(client, "other_leader_rbac@test.com", full_name="Other Leader")
    promote_role(db, "other_leader_rbac@test.com", UserRole.team_leader)
    headers_l2 = {"Authorization": f"Bearer {token_l2}"}

    # Leader 2 tries to create a task on Leader 1's work assignment
    r = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Intrusion task",
        "assignee_ids": [],
    }, headers=headers_l2)
    assert r.status_code == 403
    assert "not authorized" in r.json()["detail"].lower()

def test_assigned_tasks_appear_in_employee_dashboard(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    r_task = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Employee Dashboard Task",
        "assignee_ids": [emp.id],
    }, headers=headers_l)
    assert r_task.status_code == 201
    task_id = r_task.json()["id"]

    headers_e = {"Authorization": f"Bearer {employee_token}"}
    r_list = client.get("/api/tasks/", headers=headers_e)
    assert r_list.status_code == 200
    emp_tasks = r_list.json()
    assert any(t["id"] == task_id for t in emp_tasks)

def test_employee_progress_and_review_workflow(client, manager_token, leader_token, employee_token, db):
    work_id, leader, emp, team, headers_l, headers_m = _setup_teams_and_work(client, manager_token, leader_token, db)

    task = client.post("/api/tasks/", json={
        "work_assignment_id": work_id,
        "title": "Full Workflow Task",
        "assignee_ids": [emp.id],
    }, headers=headers_l).json()
    task_id = task["id"]

    headers_e = {"Authorization": f"Bearer {employee_token}"}

    # 1. Acknowledge
    r_ack = client.post(f"/api/tasks/{task_id}/acknowledge", headers=headers_e)
    assert r_ack.status_code == 200

    # 2. Update progress
    r_prog = client.patch(f"/api/tasks/{task_id}/progress", json={"progress_pct": 75}, headers=headers_e)
    assert r_prog.status_code == 200
    assert r_prog.json()["progress_pct"] == 75

    # 3. Submit
    r_sub = client.post(f"/api/tasks/{task_id}/submit", json={"submission_note": "Deliverable complete"}, headers=headers_e)
    assert r_sub.status_code == 200

    # 4. Review & Approve
    r_rev = client.post(f"/api/tasks/{task_id}/review", json={"approved": True, "review_note": "Great work!"}, headers=headers_l)
    assert r_rev.status_code == 200
    assert r_rev.json()["status"] == "completed"
