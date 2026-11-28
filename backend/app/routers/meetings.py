from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models.meeting import Meeting, MeetingParticipant, MeetingStatus, ParticipantResponse
from app.models.team import TeamMember
from app.models.user import User
from app.schemas.meeting import MeetingCreate, MeetingUpdate, MeetingCancel, ParticipantRespondRequest, MeetingOut
from app.services.notification_service import create_notification
from app.models.notification import NotificationType

router = APIRouter(prefix="/api/meetings", tags=["Meetings"])

def _add_participants(db, meeting_id, user_ids, existing_ids):
    for uid in user_ids:
        if uid not in existing_ids:
            db.add(MeetingParticipant(meeting_id=meeting_id, user_id=uid))
            existing_ids.add(uid)
            create_notification(db, uid, NotificationType.meeting_invited,
                                "Meeting Invitation", f"You are invited to meeting ID {meeting_id}",
                                {"meeting_id": meeting_id})

@router.post("/", response_model=MeetingOut, status_code=201)
def create_meeting(body: MeetingCreate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    meeting = Meeting(
        title=body.title, description=body.description,
        organizer_id=manager.id, scheduled_at=body.scheduled_at,
        duration_minutes=body.duration_minutes, location=body.location,
        meeting_link=body.meeting_link, project_id=body.project_id,
    )
    db.add(meeting)
    db.flush()
    existing_ids = set()
    # Add organizer
    db.add(MeetingParticipant(meeting_id=meeting.id, user_id=manager.id, response=ParticipantResponse.accepted))
    existing_ids.add(manager.id)
    # Add individual participants
    _add_participants(db, meeting.id, body.participant_ids, existing_ids)
    # Add team members
    for team_id in body.team_ids:
        members = db.query(TeamMember).filter(TeamMember.team_id == team_id).all()
        _add_participants(db, meeting.id, [m.user_id for m in members], existing_ids)
    db.commit()
    db.refresh(meeting)
    return meeting

@router.get("/", response_model=List[MeetingOut])
def list_meetings(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role.value == "manager":
        return db.query(Meeting).all()
    participant_rows = db.query(MeetingParticipant).filter(MeetingParticipant.user_id == user.id).all()
    meeting_ids = [p.meeting_id for p in participant_rows]
    return db.query(Meeting).filter(Meeting.id.in_(meeting_ids)).all()

@router.get("/{meeting_id}", response_model=MeetingOut)
def get_meeting(meeting_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(404, "Meeting not found")
    return meeting

@router.patch("/{meeting_id}", response_model=MeetingOut)
def update_meeting(meeting_id: int, body: MeetingUpdate, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(404, "Meeting not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(meeting, k, v)
    # Notify participants of change
    for p in meeting.participants:
        if p.user_id != manager.id:
            create_notification(db, p.user_id, NotificationType.meeting_changed,
                                "Meeting Updated", f"Meeting '{meeting.title}' has been updated",
                                {"meeting_id": meeting_id})
    db.commit()
    db.refresh(meeting)
    return meeting

@router.post("/{meeting_id}/cancel", response_model=MeetingOut)
def cancel_meeting(meeting_id: int, body: MeetingCancel, db: Session = Depends(get_db), manager: User = Depends(require_manager)):
    meeting = db.query(Meeting).filter(Meeting.id == meeting_id).first()
    if not meeting:
        raise HTTPException(404, "Meeting not found")
    meeting.status = MeetingStatus.cancelled
    meeting.cancel_reason = body.reason
    for p in meeting.participants:
        if p.user_id != manager.id:
            create_notification(db, p.user_id, NotificationType.meeting_cancelled,
                                "Meeting Cancelled", f"Meeting '{meeting.title}' has been cancelled",
                                {"meeting_id": meeting_id, "reason": body.reason})
    db.commit()
    db.refresh(meeting)
    return meeting

@router.post("/{meeting_id}/respond")
def respond_to_meeting(meeting_id: int, body: ParticipantRespondRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    p = db.query(MeetingParticipant).filter(
        MeetingParticipant.meeting_id == meeting_id, MeetingParticipant.user_id == user.id
    ).first()
    if not p:
        raise HTTPException(404, "You are not a participant of this meeting")
    p.response = body.response
    p.responded_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": f"Response recorded: {body.response.value}"}
