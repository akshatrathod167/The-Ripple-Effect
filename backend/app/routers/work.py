from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from datetime import date
import os, shutil, uuid
from app.database import get_db
from app.dependencies import get_current_user, require_manager, require_team_leader
from app.models.work import WorkAssignment, WorkDocument, WorkStatus
from app.models.user import User, UserRole
from app.schemas.work import WorkCreate, WorkUpdate, WorkStatusUpdate, WorkOut
from app.services.notification_service import create_notification
from app.services.audit_service import log_action
from app.models.notification import NotificationType
from app.core.config import settings

router = APIRouter(prefix="/api/work", tags=["Work Assignments"])

@router.post("/", response_model=WorkOut, status_code=201)
def create_work(body: WorkCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    work = WorkAssignment(**body.model_dump(), assigned_by_id=manager.id, status=WorkStatus.draft)
    db.add(work)
    db.flush()
    log_action(db, actor_id=manager.id, action="create_work", entity_type="WorkAssignment", entity_id=work.id)
    db.commit()
    db.refresh(work)
    return work

@router.post("/{work_id}/publish", response_model=WorkOut)
def publish_work(work_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == work_id).first()
    if not work:
        raise HTTPException(404, "Work not found")
    if work.status != WorkStatus.draft:
        raise HTTPException(400, "Only draft work can be published")
    work.status = WorkStatus.published
    if work.assigned_to_leader_id:
        create_notification(db, work.assigned_to_leader_id, NotificationType.work_assigned,
                            "New Work Assignment", f"You have been assigned work: {work.title}",
                            {"work_id": work.id})
    db.commit()
    db.refresh(work)
    return work

@router.get("/", response_model=List[WorkOut])
def list_work(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role == UserRole.manager:
        return db.query(WorkAssignment).all()
    elif user.role == UserRole.team_leader:
        return db.query(WorkAssignment).filter(WorkAssignment.assigned_to_leader_id == user.id).all()
    return []

@router.get("/{work_id}", response_model=WorkOut)
def get_work(work_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == work_id).first()
    if not work:
        raise HTTPException(404, "Work not found")
    return work

@router.patch("/{work_id}", response_model=WorkOut)
def update_work(work_id: int, body: WorkUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == work_id).first()
    if not work:
        raise HTTPException(404, "Work not found")
    old_deadline = work.deadline
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(work, k, v)
    db.flush()
    # Notify on deadline change
    if body.deadline and body.deadline != old_deadline and work.assigned_to_leader_id:
        create_notification(db, work.assigned_to_leader_id, NotificationType.deadline_changed,
                            "Deadline Changed", f"Deadline for '{work.title}' changed to {body.deadline}",
                            {"work_id": work.id, "new_deadline": str(body.deadline)})
    db.commit()
    db.refresh(work)
    return work

@router.patch("/{work_id}/status", response_model=WorkOut)
def update_work_status(work_id: int, body: WorkStatusUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == work_id).first()
    if not work:
        raise HTTPException(404, "Work not found")
    # Team leader actions
    if user.role == UserRole.team_leader:
        if work.assigned_to_leader_id != user.id:
            raise HTTPException(403, "Not authorized for this work")
        allowed = {WorkStatus.accepted, WorkStatus.rejected, WorkStatus.clarification_requested}
        if body.status not in allowed:
            raise HTTPException(400, f"Team leader can only set: {[s.value for s in allowed]}")
    elif user.role != UserRole.manager:
        raise HTTPException(403, "Not authorized")
    old_status = work.status
    work.status = body.status
    if body.reason:
        if body.status == WorkStatus.rejected:
            work.rejection_reason = body.reason
        elif body.status == WorkStatus.clarification_requested:
            work.clarification_note = body.reason
    # Notify manager on acceptance/rejection
    if work.assigned_by_id and body.status in (WorkStatus.accepted, WorkStatus.rejected):
        notif_type = NotificationType.work_accepted if body.status == WorkStatus.accepted else NotificationType.work_rejected
        create_notification(db, work.assigned_by_id, notif_type,
                            f"Work {body.status.value.title()}", f"Work '{work.title}' was {body.status.value}",
                            {"work_id": work.id})
    db.commit()
    db.refresh(work)
    return work

@router.post("/{work_id}/documents", status_code=201)
def upload_document(work_id: int, file: UploadFile = File(...),
                    db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == work_id).first()
    if not work:
        raise HTTPException(404, "Work not found")
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename)[1]
    fname = f"{uuid.uuid4()}{ext}"
    fpath = os.path.join(settings.UPLOAD_DIR, fname)
    with open(fpath, "wb") as f:
        shutil.copyfileobj(file.file, f)
    doc = WorkDocument(work_assignment_id=work_id, filename=file.filename,
                       filepath=fpath, uploaded_by_id=user.id,
                       mime_type=file.content_type)
    db.add(doc)
    db.commit()
    return {"message": "Uploaded", "document_id": doc.id, "filename": file.filename}

@router.delete("/{work_id}", status_code=204)
def cancel_work(work_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    work = db.query(WorkAssignment).filter(WorkAssignment.id == work_id).first()
    if not work:
        raise HTTPException(404, "Work not found")
    work.status = WorkStatus.cancelled
    db.commit()
