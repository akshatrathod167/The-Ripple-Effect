from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import date, datetime
from app.models.work import WorkStatus

class WorkCreate(BaseModel):
    project_id: int
    title: str
    description: Optional[str] = None
    assigned_to_leader_id: Optional[int] = None
    deadline: Optional[date] = None
    priority: Optional[str] = "medium"

class WorkUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    assigned_to_leader_id: Optional[int] = None
    deadline: Optional[date] = None
    priority: Optional[str] = None

class WorkStatusUpdate(BaseModel):
    status: WorkStatus
    reason: Optional[str] = None

class WorkOut(BaseModel):
    id: int
    project_id: int
    title: str
    description: Optional[str]
    assigned_to_leader_id: Optional[int]
    assigned_by_id: Optional[int]
    status: WorkStatus
    deadline: Optional[date]
    priority: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
