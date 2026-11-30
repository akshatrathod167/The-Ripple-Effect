from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.project import Project, project_departments, project_leaders
from app.models.department import Department
from app.models.user import User, UserRole
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectOut
from app.services.audit_service import log_action

router = APIRouter(prefix="/api/projects", tags=["Projects"])

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from datetime import datetime, timezone, date
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.project import Project, ProjectStatus, project_departments, project_leaders
from app.models.department import Department
from app.models.team import Team, TeamMember
from app.models.user import User, UserRole
from app.models.work import WorkAssignment, WorkStatus
from app.models.task import Task, TaskAssignee, TaskStatus
from app.models.audit import AuditLog
from app.models.notification import Notification, NotificationType
from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    ProjectOut,
    ProjectOverviewOut,
    ProjectTeamProgress,
    ProjectActivityItem,
)
from app.services.audit_service import log_action
from app.services.notification_service import create_notification

router = APIRouter(prefix="/api/projects", tags=["Projects"])

@router.post("/", response_model=ProjectOut, status_code=201)
def create_project(body: ProjectCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    # 1. Create Project Record
    status = ProjectStatus.active if body.publish else ProjectStatus.draft
    p = Project(
        title=body.title.strip(),
        description=body.description.strip() if body.description else None,
        priority=body.priority or "medium",
        category=body.category or "Operations",
        objectives=body.objectives.strip() if body.objectives else None,
        scope=body.scope.strip() if body.scope else None,
        requirements=body.requirements.strip() if body.requirements else None,
        instructions=body.instructions.strip() if body.instructions else None,
        deliverables=body.deliverables.strip() if body.deliverables else None,
        success_criteria=body.success_criteria.strip() if body.success_criteria else None,
        confidentiality=body.confidentiality or "Internal",
        status=status,
        manager_id=manager.id,
        start_date=body.start_date,
        end_date=body.end_date,
    )
    db.add(p)
    db.flush()

    # 2. Attach Departments
    if body.department_ids:
        depts = db.query(Department).filter(Department.id.in_(body.department_ids)).all()
        p.departments = depts

    # 3. Attach Leaders & Automatic Work Assignment
    if body.leader_ids:
        leaders = db.query(User).filter(User.id.in_(body.leader_ids), User.role == UserRole.team_leader).all()
        p.assigned_leaders = leaders

        # Construct unified description
        desc_parts = []
        if body.description:
            desc_parts.append(body.description)
        if body.objectives:
            desc_parts.append(f"Objectives: {body.objectives}")
        if body.scope:
            desc_parts.append(f"Scope: {body.scope}")
        if body.requirements:
            desc_parts.append(f"Requirements: {body.requirements}")
        if body.instructions:
            desc_parts.append(f"Instructions: {body.instructions}")
        if body.deliverables:
            desc_parts.append(f"Expected Deliverables: {body.deliverables}")
        if body.success_criteria:
            desc_parts.append(f"Success Criteria: {body.success_criteria}")

        combined_desc = "\n\n".join(desc_parts) if desc_parts else p.title

        for leader in leaders:
            # Check existing assignment to avoid duplicates
            existing_wa = (
                db.query(WorkAssignment)
                .filter(WorkAssignment.project_id == p.id, WorkAssignment.assigned_to_leader_id == leader.id)
                .first()
            )
            if not existing_wa:
                # Find leader's team name
                team = db.query(Team).filter(Team.leader_id == leader.id).first()
                team_name = team.name if team else "Core Deliverable"

                team_deadline = None
                if body.team_deadlines and str(leader.id) in body.team_deadlines:
                    try:
                        team_deadline = date.fromisoformat(body.team_deadlines[str(leader.id)])
                    except Exception:
                        team_deadline = body.end_date
                else:
                    team_deadline = body.end_date

                wa = WorkAssignment(
                    project_id=p.id,
                    title=f"{p.title} — {team_name}",
                    description=combined_desc,
                    assigned_to_leader_id=leader.id,
                    assigned_by_id=manager.id,
                    status=WorkStatus.published if body.publish else WorkStatus.draft,
                    deadline=team_deadline,
                    priority=body.priority or "medium",
                )
                db.add(wa)
                db.flush()

                if body.publish:
                    create_notification(
                        db=db,
                        user_id=leader.id,
                        title=f"New Work Assignment: {p.title}",
                        message=f"You have been assigned to lead '{wa.title}' under project '{p.title}'. Due {team_deadline or 'TBD'}.",
                        type=NotificationType.work_assigned,
                    )

    action_name = "publish_project" if body.publish else "create_project_draft"
    log_action(
        db,
        actor_id=manager.id,
        action=action_name,
        entity_type="Project",
        entity_id=p.id,
        changes={"published": body.publish, "assigned_leaders_count": len(body.leader_ids)},
    )
    db.commit()
    db.refresh(p)
    return p

@router.get("/", response_model=List[ProjectOut])
def list_projects(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    for p in projects:
        p.departments_count = len(p.departments)
        p.leaders_count = len(p.assigned_leaders)
        p.work_assignments_count = len(p.work_assignments)
    return projects

@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    p.departments_count = len(p.departments)
    p.leaders_count = len(p.assigned_leaders)
    p.work_assignments_count = len(p.work_assignments)
    return p

@router.get("/{project_id}/overview", response_model=ProjectOverviewOut)
def get_project_overview(project_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")

    work_assignments = db.query(WorkAssignment).filter(WorkAssignment.project_id == project_id).all()
    wa_ids = [w.id for w in work_assignments]

    tasks: List[Task] = []
    if wa_ids:
        tasks = db.query(Task).filter(Task.work_assignment_id.in_(wa_ids)).all()

    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t.status == TaskStatus.completed)
    pending_tasks = sum(1 for t in tasks if t.status in (TaskStatus.draft, TaskStatus.assigned, TaskStatus.pending_review))
    in_progress_tasks = sum(1 for t in tasks if t.status == TaskStatus.in_progress)
    blocked_tasks = sum(1 for t in tasks if t.status == TaskStatus.blocked)

    today = date.today()
    overdue_tasks = sum(
        1 for t in tasks
        if t.deadline and t.deadline < today and t.status != TaskStatus.completed
    )

    overall_progress = int(round((completed_tasks / total_tasks * 100))) if total_tasks > 0 else 0

    # Distinct employees involved in tasks
    task_ids = [t.id for t in tasks]
    total_employees = 0
    if task_ids:
        total_employees = (
            db.query(TaskAssignee.user_id)
            .filter(TaskAssignee.task_id.in_(task_ids))
            .distinct()
            .count()
        )

    # Teams involved
    leader_ids = [w.assigned_to_leader_id for w in work_assignments if w.assigned_to_leader_id]
    teams = db.query(Team).filter(Team.leader_id.in_(leader_ids)).all() if leader_ids else []
    total_teams = max(len(teams), len(p.departments), len(work_assignments))

    # Team & Leader Progress
    progress_by_team: List[ProjectTeamProgress] = []
    progress_by_leader: List[ProjectTeamProgress] = []

    for wa in work_assignments:
        wa_tasks = [t for t in tasks if t.work_assignment_id == wa.id]
        t_count = len(wa_tasks)
        c_count = sum(1 for t in wa_tasks if t.status == TaskStatus.completed)
        prog = int(round((c_count / t_count * 100))) if t_count > 0 else (100 if wa.status == WorkStatus.completed else 0)

        leader = wa.assigned_leader
        l_name = leader.full_name if leader else "Unassigned Leader"
        t_title = wa.title.split("—")[-1].strip() if "—" in wa.title else wa.title

        progress_by_team.append(ProjectTeamProgress(
            name=t_title,
            progress_pct=prog,
            tasks_count=t_count,
            completed_count=c_count,
            leader_name=l_name,
        ))

        progress_by_leader.append(ProjectTeamProgress(
            name=l_name,
            progress_pct=prog,
            tasks_count=t_count,
            completed_count=c_count,
            leader_name=l_name,
        ))

    # Task status distribution
    task_dist = {
        "completed": completed_tasks,
        "in_progress": in_progress_tasks,
        "pending": pending_tasks,
        "blocked": blocked_tasks,
    }

    # Project Activity timeline from audit logs
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.entity_type == "Project", AuditLog.entity_id == project_id)
        .order_by(AuditLog.created_at.desc())
        .limit(20)
        .all()
    )

    activities: List[ProjectActivityItem] = []
    for log in logs:
        actor = log.actor.full_name if log.actor else "System"
        activities.append(ProjectActivityItem(
            id=log.id,
            action=log.action.replace("_", " ").title(),
            actor_name=actor,
            details=f"{actor} executed {log.action}",
            timestamp=log.created_at.isoformat() if log.created_at else datetime.now(timezone.utc).isoformat(),
        ))

    # Always include baseline creation event if empty
    if not activities:
        activities.append(ProjectActivityItem(
            id=1,
            action="Project Initialized",
            actor_name=p.manager.full_name if p.manager else "Manager",
            details=f"Project '{p.title}' initialized with status {p.status.value}",
            timestamp=p.created_at.isoformat() if p.created_at else datetime.now(timezone.utc).isoformat(),
        ))

    return ProjectOverviewOut(
        project_id=p.id,
        title=p.title,
        status=p.status.value,
        priority=p.priority or "medium",
        overall_progress=overall_progress,
        total_teams=total_teams,
        total_leaders=len(p.assigned_leaders),
        total_employees=total_employees,
        total_tasks=total_tasks,
        completed_tasks=completed_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        blocked_tasks=blocked_tasks,
        overdue_tasks=overdue_tasks,
        progress_by_team=progress_by_team,
        progress_by_leader=progress_by_leader,
        task_status_distribution=task_dist,
        activities=activities,
    )

@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, body: ProjectUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")

    update_data = body.model_dump(exclude_none=True)
    dept_ids = update_data.pop("department_ids", None)
    leader_ids = update_data.pop("leader_ids", None)
    should_publish = update_data.pop("publish", None)

    for k, v in update_data.items():
        setattr(p, k, v)

    if should_publish is True:
        p.status = ProjectStatus.active
        # Also publish all linked work assignments
        linked_was = db.query(WorkAssignment).filter(WorkAssignment.project_id == p.id).all()
        for wa in linked_was:
            if wa.status == WorkStatus.draft:
                wa.status = WorkStatus.published
                if wa.assigned_to_leader_id:
                    create_notification(
                        db=db,
                        user_id=wa.assigned_to_leader_id,
                        title=f"Work Assignment Published: {p.title}",
                        message=f"Work assignment '{wa.title}' under '{p.title}' has been published.",
                        type=NotificationType.work_assigned,
                    )

    if dept_ids is not None:
        p.departments = db.query(Department).filter(Department.id.in_(dept_ids)).all()

    if leader_ids is not None:
        new_leaders = db.query(User).filter(User.id.in_(leader_ids), User.role == UserRole.team_leader).all()
        p.assigned_leaders = new_leaders

        # Create assignments for any newly added leaders
        for leader in new_leaders:
            existing_wa = (
                db.query(WorkAssignment)
                .filter(WorkAssignment.project_id == p.id, WorkAssignment.assigned_to_leader_id == leader.id)
                .first()
            )
            if not existing_wa:
                team = db.query(Team).filter(Team.leader_id == leader.id).first()
                team_name = team.name if team else "Deliverable"
                new_wa = WorkAssignment(
                    project_id=p.id,
                    title=f"{p.title} — {team_name}",
                    description=p.instructions or p.description or p.title,
                    assigned_to_leader_id=leader.id,
                    assigned_by_id=manager.id,
                    status=WorkStatus.published if p.status == ProjectStatus.active else WorkStatus.draft,
                    deadline=p.end_date,
                    priority=p.priority or "medium",
                )
                db.add(new_wa)
                db.flush()
                if p.status == ProjectStatus.active:
                    create_notification(
                        db=db,
                        user_id=leader.id,
                        title=f"New Work Assignment: {p.title}",
                        message=f"You have been assigned to lead '{new_wa.title}' under '{p.title}'.",
                        type=NotificationType.work_assigned,
                    )

    log_action(db, actor_id=manager.id, action="update_project", entity_type="Project", entity_id=p.id)
    db.commit()
    db.refresh(p)
    return p

@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p:
        raise HTTPException(404, "Project not found")
    log_action(db, actor_id=manager.id, action="delete_project", entity_type="Project", entity_id=p.id)
    db.delete(p)
    db.commit()
