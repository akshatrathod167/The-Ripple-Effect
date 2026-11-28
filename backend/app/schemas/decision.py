from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime
from app.models.decision import DecisionStatus

class DecisionCreate(BaseModel):
    title: str
    description: Optional[str] = None
    project_id: Optional[int] = None

class DecisionUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None

class DecisionApprove(BaseModel):
    approved: bool
    reason: Optional[str] = None

class DecisionReverse(BaseModel):
    reversal_reason: str

class DecisionOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    created_by_id: Optional[int]
    approved_by_id: Optional[int]
    status: DecisionStatus
    project_id: Optional[int]
    reversal_reason: Optional[str]
    created_at: datetime
    approved_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)
