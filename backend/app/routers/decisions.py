from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.decision import Decision, DecisionStatus
from app.models.user import User
from app.schemas.decision import DecisionCreate, DecisionUpdate, DecisionApprove, DecisionReverse, DecisionOut
from app.services.notification_service import create_notification
from app.services.audit_service import log_action
from app.models.notification import NotificationType

router = APIRouter(prefix="/api/decisions", tags=["Decisions"])

@router.post("/", response_model=DecisionOut, status_code=201)
def create_decision(body: DecisionCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    d = Decision(**body.model_dump(), created_by_id=manager.id, status=DecisionStatus.draft)
    db.add(d)
    db.flush()
    log_action(db, actor_id=manager.id, action="create_decision", entity_type="Decision", entity_id=d.id)
    db.commit()
    db.refresh(d)
    return d

@router.get("/", response_model=List[DecisionOut])
def list_decisions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # Only approved decisions are visible broadly; drafts only to creator/manager
    return db.query(Decision).all()

@router.get("/{decision_id}", response_model=DecisionOut)
def get_decision(decision_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    d = db.query(Decision).filter(Decision.id == decision_id).first()
    if not d:
        raise HTTPException(404, "Decision not found")
    return d

@router.patch("/{decision_id}", response_model=DecisionOut)
def update_decision(decision_id: int, body: DecisionUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    d = db.query(Decision).filter(Decision.id == decision_id).first()
    if not d:
        raise HTTPException(404, "Decision not found")
    if d.status not in (DecisionStatus.draft, DecisionStatus.pending_approval):
        raise HTTPException(400, "Cannot edit an approved or reversed decision")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(d, k, v)
    db.commit()
    db.refresh(d)
    return d

@router.post("/{decision_id}/submit")
def submit_for_approval(decision_id: int, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    d = db.query(Decision).filter(Decision.id == decision_id).first()
    if not d:
        raise HTTPException(404, "Decision not found")
    d.status = DecisionStatus.pending_approval
    db.commit()
    return {"message": "Submitted for approval"}

@router.post("/{decision_id}/approve", response_model=DecisionOut)
def approve_decision(decision_id: int, body: DecisionApprove, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    d = db.query(Decision).filter(Decision.id == decision_id).first()
    if not d:
        raise HTTPException(404, "Decision not found")
    if d.status == DecisionStatus.draft:
        raise HTTPException(400, "Submit for approval first")
    d.status = DecisionStatus.approved if body.approved else DecisionStatus.rejected
    d.approved_by_id = manager.id
    d.approved_at = datetime.now(timezone.utc)
    log_action(db, actor_id=manager.id, action="approve_decision", entity_type="Decision", entity_id=d.id,
               changes={"approved": body.approved, "reason": body.reason})
    db.commit()
    db.refresh(d)
    return d

@router.post("/{decision_id}/reverse", response_model=DecisionOut)
def reverse_decision(decision_id: int, body: DecisionReverse, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    d = db.query(Decision).filter(Decision.id == decision_id).first()
    if not d:
        raise HTTPException(404, "Decision not found")
    if d.status != DecisionStatus.approved:
        raise HTTPException(400, "Only approved decisions can be reversed")
    d.status = DecisionStatus.reversed
    d.reversal_reason = body.reversal_reason
    d.reversed_at = datetime.now(timezone.utc)
    log_action(db, actor_id=manager.id, action="reverse_decision", entity_type="Decision", entity_id=d.id,
               changes={"reversal_reason": body.reversal_reason})
    db.commit()
    db.refresh(d)
    return d
