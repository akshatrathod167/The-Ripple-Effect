from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.database import get_db
from app.dependencies import require_manager, get_current_user, require_team_leader
from app.models.project import Project, ProjectStatus
from app.models.work import WorkAssignment, WorkStatus
from app.models.task import Task, TaskStatus, TaskAssignee
from app.models.user import User, UserRole

router = APIRouter(prefix="/api/reports", tags=["Reports"])

@router.get("/overview")
def overview(db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    return {
        "total_projects": db.query(Project).count(),
        "active_projects": db.query(Project).filter(Project.status == ProjectStatus.active).count(),
        "total_work_assignments": db.query(WorkAssignment).count(),
        "total_tasks": db.query(Task).count(),
        "tasks_completed": db.query(Task).filter(Task.status == TaskStatus.completed).count(),
        "tasks_blocked": db.query(Task).filter(Task.status == TaskStatus.blocked).count(),
        "total_users": db.query(User).count(),
    }

@router.get("/project/{project_id}")
def project_report(project_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        from fastapi import HTTPException
        raise HTTPException(404, "Project not found")
    works = db.query(WorkAssignment).filter(WorkAssignment.project_id == project_id).all()
    work_ids = [w.id for w in works]
    tasks = db.query(Task).filter(Task.work_assignment_id.in_(work_ids)).all() if work_ids else []
    avg_progress = sum(t.progress_pct for t in tasks) / len(tasks) if tasks else 0
    return {
        "project_id": project_id,
        "title": project.title,
        "status": project.status.value,
        "total_work_assignments": len(works),
        "total_tasks": len(tasks),
        "avg_progress_pct": round(avg_progress, 2),
        "tasks_by_status": {s.value: sum(1 for t in tasks if t.status == s) for s in TaskStatus},
    }

@router.get("/my-team")
def my_team_report(db: Session = Depends(get_db), leader: User = Depends(require_team_leader)):
    tasks = db.query(Task).filter(Task.created_by_id == leader.id).all()
    return {
        "tasks_created": len(tasks),
        "tasks_by_status": {s.value: sum(1 for t in tasks if t.status == s) for s in TaskStatus},
        "avg_progress": round(sum(t.progress_pct for t in tasks) / len(tasks), 2) if tasks else 0,
    }
