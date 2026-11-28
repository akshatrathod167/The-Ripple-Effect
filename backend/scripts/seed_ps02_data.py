import os
import sys
import json
from datetime import datetime, timezone, date

BACKEND_DIR = "/Users/ashwin_1708/The-Ripple-Effect/backend"
SCRATCH_DIR = "/Users/ashwin_1708/.gemini/antigravity/brain/a090d919-176f-484d-885e-8778639cc9e3/scratch"
DB_PATH = os.path.join(SCRATCH_DIR, "local_rippleops.db")

os.environ.setdefault("DATABASE_URL", f"sqlite:///{DB_PATH}")
sys.path.insert(0, BACKEND_DIR)

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import app.database as app_db
from app.database import Base
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.department import Department
from app.models.team import Team, TeamMember
from app.models.project import Project, ProjectStatus
from app.models.work import WorkAssignment, WorkStatus
from app.models.task import Task, TaskAssignee, TaskStatus
from app.models.decision import Decision, DecisionStatus
from app.models.dependency import Dependency, DependencyType
from app.models.impact import ImpactRecord, ImpactLevel
from app.models.notification import Notification, NotificationType

engine = create_engine(f"sqlite:///{DB_PATH}", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base.metadata.create_all(bind=engine)

def seed():
    db = SessionLocal()
    json_path = os.path.join(BACKEND_DIR, "../data/PS02_Ripple_Effect.json")
    if not os.path.exists(json_path):
        json_path = "./data/PS02_Ripple_Effect.json"
    
    with open(json_path, "r") as f:
        data = json.load(f)

    employees_data = data["Employees"]
    work_data = data["Work_Items"]
    dep_data = data["Dependencies"]
    dec_data = data["Decisions"]
    rules_data = data["Rules"]

    print(f"Loaded {len(employees_data)} employees, {len(work_data)} work items, {len(dep_data)} dependencies, {len(dec_data)} decisions.")

    # 1. Departments & Teams
    dept_names = list(dict.fromkeys([e["team"] for e in employees_data]))
    dept_map = {}
    team_map = {}

    for d_name in dept_names:
        dept = db.query(Department).filter(Department.name == d_name).first()
        if not dept:
            dept = Department(name=d_name, description=f"{d_name} Department (PS-02)")
            db.add(dept)
            db.flush()
        dept_map[d_name] = dept

        team = db.query(Team).filter(Team.name == f"{d_name} Team", Team.department_id == dept.id).first()
        if not team:
            team = Team(name=f"{d_name} Team", department_id=dept.id, description=f"Functional team for {d_name}")
            db.add(team)
            db.flush()
        team_map[d_name] = team

    # 2. Employees -> Users
    user_map = {} # emp_id -> User
    default_pass = hash_password("Password@123")

    for emp in employees_data:
        emp_id = emp["employee_id"]
        email = f"{emp_id.lower()}@rippleops.demo"
        user = db.query(User).filter(User.email == email).first()
        
        role_str = emp["role"].strip().lower()
        if role_str == "manager":
            user_role = UserRole.manager
        elif role_str == "specialist":
            user_role = UserRole.team_leader
        else:
            user_role = UserRole.employee

        dept = dept_map.get(emp["team"])
        dept_id = dept.id if dept else None

        clean_name = f"{emp['team']} {emp['role']} ({emp_id})"

        if not user:
            user = User(
                email=email,
                full_name=clean_name,
                hashed_password=default_pass,
                role=user_role,
                department_id=dept_id,
                is_active=True,
                is_verified=True,
            )
            db.add(user)
            db.flush()
        else:
            user.role = user_role
            user.department_id = dept_id
            user.full_name = clean_name
            db.flush()
            
        user_map[emp_id] = user

    # Assign team leaders and team members
    for emp in employees_data:
        emp_id = emp["employee_id"]
        user = user_map[emp_id]
        team = team_map.get(emp["team"])
        if not team:
            continue
        
        role_str = emp["role"].strip().lower()
        if role_str == "specialist":
            team.leader_id = user.id
        elif role_str == "associate":
            # Add to team_members
            existing_tm = db.query(TeamMember).filter(TeamMember.team_id == team.id, TeamMember.user_id == user.id).first()
            if not existing_tm:
                db.add(TeamMember(team_id=team.id, user_id=user.id))

    db.flush()

    # 3. Programs -> Projects
    program_ids = list(dict.fromkeys([w["program_id"] for w in work_data]))
    project_map = {} # "P001" -> Project

    for pid in program_ids:
        proj = db.query(Project).filter(Project.title.startswith(f"[{pid}]")).first()
        if not proj:
            proj = Project(
                title=f"[{pid}] Strategic Program {pid}",
                description=f"Enterprise initiatives under {pid} (PS-02 Dataset)",
                status=ProjectStatus.active,
                manager_id=user_map.get("E001", user_map.get(list(user_map.keys())[0])).id,
                start_date=date(2026, 9, 1),
                end_date=date(2026, 12, 31),
            )
            db.add(proj)
            db.flush()
        project_map[pid] = proj

    # 4. Work Items -> WorkAssignment
    work_map = {} # "W001" -> WorkAssignment
    for w in work_data:
        wid = w["work_id"]
        pid = w["program_id"]
        proj = project_map.get(pid)
        owner = user_map.get(w["owner_id"])
        
        status_raw = w.get("status", "Open").strip().lower()
        work_status = WorkStatus.completed if status_raw == "closed" else WorkStatus.accepted

        due_str = w.get("due_date", "")
        due_val = None
        if due_str:
            try:
                due_val = datetime.strptime(due_str, "%Y-%m-%d").date()
            except Exception:
                due_val = None

        wa = db.query(WorkAssignment).filter(WorkAssignment.title.startswith(f"[{wid}]")).first()
        if not wa:
            wa = WorkAssignment(
                project_id=proj.id,
                title=f"[{wid}] {w['deliverable']} - {w['team']}",
                description=f"Deliverable: {w['deliverable']} | Program: {pid} | Owner: {w['owner_id']} | Visibility: {w['visibility']}",
                assigned_to_leader_id=owner.id if owner and owner.role == UserRole.team_leader else None,
                assigned_by_id=proj.manager_id,
                status=work_status,
                deadline=due_val,
                priority="high" if w["visibility"].lower() == "confidential" else "medium",
            )
            db.add(wa)
            db.flush()
        work_map[wid] = wa

    # 5. Dependencies -> Dependency table
    # Clear old dataset dependencies to re-sync
    db.query(Dependency).filter(Dependency.dep_type == DependencyType.dataset).delete()
    
    # Map work items to their visibility
    work_vis = {w["work_id"]: w["visibility"].lower() == "confidential" for w in work_data}

    for dep in dep_data:
        # Note: Rule R2 states "Follow prerequisite to dependent transitively"
        # Dependent requires Prerequisite. So source of impact is prerequisite_work_id, target is dependent_work_id.
        prereq = dep["prerequisite_work_id"]
        dependent = dep["dependent_work_id"]
        rel = dep.get("relationship", "requires")

        src_wa = work_map.get(prereq)
        tgt_wa = work_map.get(dependent)
        is_conf = work_vis.get(prereq, False) or work_vis.get(dependent, False)

        db_dep = Dependency(
            source_id=src_wa.id if src_wa else 0,
            target_id=tgt_wa.id if tgt_wa else 0,
            dep_type=DependencyType.dataset,
            source_node=prereq,
            target_node=dependent,
            description=rel,
            weight="1.0",
            is_confidential="yes" if is_conf else "no",
        )
        db.add(db_dep)

    db.flush()

    # 6. Decisions -> Decision table
    # Build graph in-memory for immediate impact resolution
    import networkx as nx
    G = nx.DiGraph()
    for dep in dep_data:
        G.add_edge(dep["prerequisite_work_id"], dep["dependent_work_id"])

    # Clear old impact records for seeded decisions
    seeded_dec_ids = [d["decision_id"] for d in dec_data]
    
    for dec in dec_data:
        bid = dec["decision_id"]
        pid = dec["program_id"]
        root_wid = dec["root_work_id"]
        decider = user_map.get(dec["decider_id"])
        status_raw = dec.get("status", "Draft").strip().lower()
        dec_status = DecisionStatus.approved if status_raw == "approved" else DecisionStatus.draft
        
        proj = project_map.get(pid)
        reverses_id = dec.get("reverses_id", "").strip() or None

        existing_dec = db.query(Decision).filter(Decision.title.startswith(f"[{bid}]")).first()
        if not existing_dec:
            existing_dec = Decision(
                title=f"[{bid}] {dec['decision_type']} on {root_wid}",
                description=dec["decision_text"],
                created_by_id=decider.id if decider else (proj.manager_id if proj else None),
                approved_by_id=decider.id if dec_status == DecisionStatus.approved and decider else None,
                status=dec_status,
                project_id=proj.id if proj else None,
                reversal_reason=f"Reverses {reverses_id}" if reverses_id else None,
            )
            db.add(existing_dec)
            db.flush()

        # If decision is approved, compute deterministic impact and save to impact_records
        if dec_status == DecisionStatus.approved:
            # Traversal from root_wid (Rule R2: follow prerequisite to dependent transitively; include root)
            db.query(ImpactRecord).filter(ImpactRecord.decision_id == existing_dec.id).delete()
            
            if root_wid in G:
                # BFS
                visited = set()
                queue = [(root_wid, [root_wid], 0)]
                while queue:
                    curr, path, depth = queue.pop(0)
                    for nbr in G.successors(curr):
                        if nbr in visited:
                            continue
                        visited.add(nbr)
                        
                        # Find owner and leader for nbr
                        nbr_item = next((w for w in work_data if w["work_id"] == nbr), None)
                        owner_code = nbr_item["owner_id"] if nbr_item else None
                        emp_item = next((e for e in employees_data if e["employee_id"] == owner_code), None) if owner_code else None
                        mgr_code = emp_item["manager_id"] if emp_item else None
                        
                        is_conf = (nbr_item.get("visibility", "").lower() == "confidential") if nbr_item else False
                        lvl = ImpactLevel.direct if depth == 0 else ImpactLevel.indirect

                        rec = ImpactRecord(
                            decision_id=existing_dec.id,
                            affected_node=nbr,
                            impact_level=lvl,
                            dependency_path=path + [nbr],
                            responsible_employee=owner_code,
                            responsible_leader=mgr_code,
                            is_confidential="yes" if is_conf else "no",
                        )
                        db.add(rec)
                        queue.append((nbr, path + [nbr], depth + 1))

    db.commit()
    print("PS-02 Data Seeding Completed Successfully!")
    print(f"Total Users: {db.query(User).count()}")
    print(f"Total Projects: {db.query(Project).count()}")
    print(f"Total Work Assignments: {db.query(WorkAssignment).count()}")
    print(f"Total Dependencies: {db.query(Dependency).count()}")
    print(f"Total Decisions: {db.query(Decision).count()}")
    print(f"Total Impact Records: {db.query(ImpactRecord).count()}")

if __name__ == "__main__":
    seed()
