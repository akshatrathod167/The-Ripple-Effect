from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone
from app.database import get_db
from app.dependencies import get_current_user, require_team_leader
from app.models.task import Task, TaskAssignee, TaskStatus
from app.models.user import User, UserRole
from app.models.work import WorkAssignment
from app.models.team import Team, TeamMember
from app.schemas.task import (TaskCreate, TaskUpdate, TaskProgressUpdate,
                               TaskBlockerReport, TaskSubmit, TaskReview, TaskAssigneeAdd, TaskOut)
from app.services.notification_service import create_notification
from app.models.notification import NotificationType

router = APIRouter(prefix="/api/tasks", tags=["Tasks"])

@router.post("/", response_model=TaskOut, status_code=201)
def create_task(body: TaskCreate, db: Session = Depends(get_db), leader: User = Depends(require_team_leader)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == body.work_assignment_id).first()
    if not work:
        raise HTTPException(404, "Work assignment not found")

    if leader.role == UserRole.team_leader:
        if work.assigned_to_leader_id != leader.id:
            raise HTTPException(403, "You are not authorized to create tasks for this work assignment")

    if body.parent_task_id:
        parent = db.query(Task).filter(Task.id == body.parent_task_id).first()
        if not parent:
            raise HTTPException(404, "Parent task not found")
        if parent.work_assignment_id != body.work_assignment_id:
            raise HTTPException(400, "Parent task does not belong to the specified work assignment")

    # Deduplicate assignee_ids while preserving order
    deduped_assignee_ids = list(dict.fromkeys(body.assignee_ids))

    if leader.role == UserRole.team_leader:
        leader_team_ids = [t.id for t in db.query(Team.id).filter(Team.leader_id == leader.id).all()]
        authorized_emp_ids = set(
            uid for (uid,) in db.query(TeamMember.user_id)
            .join(User, User.id == TeamMember.user_id)
            .filter(
                TeamMember.team_id.in_(leader_team_ids),
                User.is_active == True,
                User.role == UserRole.employee,
            )
            .all()
        )
        authorized_emp_ids.add(leader.id)

        for uid in deduped_assignee_ids:
            if uid not in authorized_emp_ids:
                raise HTTPException(
                    400,
                    f"Unauthorized employee ID: {uid}. Assignees must belong to a team you lead."
                )
    else:
        valid_uids = set(uid for (uid,) in db.query(User.id).filter(User.is_active == True).all())
        for uid in deduped_assignee_ids:
            if uid not in valid_uids:
                raise HTTPException(400, f"Invalid assignee user ID: {uid}")

    task = Task(
        work_assignment_id=body.work_assignment_id,
        parent_task_id=body.parent_task_id,
        title=body.title,
        description=body.description,
        deadline=body.deadline,
        created_by_id=leader.id,
    )
    db.add(task)
    db.flush()

    for uid in deduped_assignee_ids:
        db.add(TaskAssignee(task_id=task.id, user_id=uid))
        create_notification(
            db,
            uid,
            NotificationType.task_assigned,
            "Task Assigned",
            f"You have been assigned: {task.title}",
            {"task_id": task.id},
        )

    db.commit()
    db.refresh(task)
    return task

@router.get("/", response_model=List[TaskOut])
def list_tasks(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role == UserRole.manager:
        return db.query(Task).all()
    elif user.role == UserRole.team_leader:
        return db.query(Task).filter(Task.created_by_id == user.id).all()
    else:
        assignee_rows = db.query(TaskAssignee).filter(TaskAssignee.user_id == user.id).all()
        task_ids = [a.task_id for a in assignee_rows]
        return db.query(Task).filter(Task.id.in_(task_ids)).all()

@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    if user.role == UserRole.employee:
        a = db.query(TaskAssignee).filter(TaskAssignee.task_id == task_id, TaskAssignee.user_id == user.id).first()
        if not a:
            raise HTTPException(403, "Access denied")
    return task

@router.patch("/{task_id}", response_model=TaskOut)
def update_task(task_id: int, body: TaskUpdate, db: Session = Depends(get_db), leader: User = Depends(require_team_leader)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(task, k, v)
    db.commit()
    db.refresh(task)
    return task

@router.post("/{task_id}/acknowledge")
def acknowledge_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    a = db.query(TaskAssignee).filter(TaskAssignee.task_id == task_id, TaskAssignee.user_id == user.id).first()
    if not a and user.role == UserRole.employee:
        raise HTTPException(403, "Not assigned")
    task.status = TaskStatus.acknowledged
    db.commit()
    return {"message": "Acknowledged"}

@router.patch("/{task_id}/progress")
def update_progress(task_id: int, body: TaskProgressUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    a = db.query(TaskAssignee).filter(TaskAssignee.task_id == task_id, TaskAssignee.user_id == user.id).first()
    if not a and user.role == UserRole.employee:
        raise HTTPException(403, "Not assigned")
    task.progress_pct = body.progress_pct
    task.status = TaskStatus.in_progress
    db.commit()
    return {"progress_pct": body.progress_pct}

@router.post("/{task_id}/blocker")
def report_blocker(task_id: int, body: TaskBlockerReport, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    task.blocker_note = body.blocker_note
    task.status = TaskStatus.blocked
    db.commit()
    return {"message": "Blocker reported"}

@router.post("/{task_id}/submit")
def submit_task(task_id: int, body: TaskSubmit, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    task.submission_note = body.submission_note
    task.status = TaskStatus.pending_review
    task.progress_pct = 100
    # Notify leader
    if task.created_by_id:
        create_notification(db, task.created_by_id, NotificationType.deliverable_reviewed,
                            "Task Submitted", f"Task '{task.title}' was submitted for review",
                            {"task_id": task.id})
    db.commit()
    return {"message": "Submitted for review"}

@router.post("/{task_id}/review")
def review_task(task_id: int, body: TaskReview, db: Session = Depends(get_db), leader: User = Depends(require_team_leader)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")
    task.review_note = body.review_note
    task.status = TaskStatus.completed if body.approved else TaskStatus.corrections_needed
    # Notify assignees
    for a in task.assignees:
        create_notification(db, a.user_id, NotificationType.deliverable_reviewed,
                            "Task Reviewed", f"Your task was {'approved' if body.approved else 'returned for corrections'}",
                            {"task_id": task.id})
    db.commit()
    return {"message": "Review recorded", "status": task.status.value}

@router.post("/{task_id}/assignees", status_code=201)
def add_assignees(task_id: int, body: TaskAssigneeAdd, db: Session = Depends(get_db), leader: User = Depends(require_team_leader)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(404, "Task not found")

    if leader.role == UserRole.team_leader:
        work = db.query(WorkAssignment).filter(WorkAssignment.id == task.work_assignment_id).first()
        if not work or work.assigned_to_leader_id != leader.id:
            raise HTTPException(403, "You are not authorized to manage this task")

        leader_team_ids = [t.id for t in db.query(Team.id).filter(Team.leader_id == leader.id).all()]
        is_authorized = db.query(TeamMember).join(User, User.id == TeamMember.user_id).filter(
            TeamMember.team_id.in_(leader_team_ids),
            TeamMember.user_id == body.user_id,
            User.is_active == True,
            User.role == UserRole.employee,
        ).first()
        if not is_authorized and body.user_id != leader.id:
            raise HTTPException(400, f"Unauthorized employee ID: {body.user_id}. Assignees must belong to a team you lead.")

    exists = db.query(TaskAssignee).filter(TaskAssignee.task_id == task_id, TaskAssignee.user_id == body.user_id).first()
    if not exists:
        db.add(TaskAssignee(task_id=task_id, user_id=body.user_id, deadline=body.deadline))
        create_notification(db, body.user_id, NotificationType.task_assigned,
                            "Task Assigned", f"You have been assigned: {task.title}",
                            {"task_id": task_id})
        db.commit()
    return {"message": "Assignee added"}
