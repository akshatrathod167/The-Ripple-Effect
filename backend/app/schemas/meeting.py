from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime
from app.models.meeting import MeetingStatus, ParticipantResponse

class MeetingCreate(BaseModel):
    title: str
    description: Optional[str] = None
    scheduled_at: datetime
    duration_minutes: int = 60
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    project_id: Optional[int] = None
    participant_ids: List[int] = []
    team_ids: List[int] = []     # auto-add all members of these teams

class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    duration_minutes: Optional[int] = None
    location: Optional[str] = None
    meeting_link: Optional[str] = None

class MeetingCancel(BaseModel):
    reason: Optional[str] = None

class ParticipantRespondRequest(BaseModel):
    response: ParticipantResponse

class MeetingOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    organizer_id: Optional[int]
    status: MeetingStatus
    scheduled_at: datetime
    duration_minutes: int
    location: Optional[str]
    meeting_link: Optional[str]
    project_id: Optional[int]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
