from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from datetime import date, datetime
from app.models.task import TaskStatus

class TaskCreate(BaseModel):
    work_assignment_id: int
    parent_task_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    deadline: Optional[date] = None
    assignee_ids: List[int] = []

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    deadline: Optional[date] = None
    status: Optional[TaskStatus] = None
    progress_pct: Optional[int] = Field(None, ge=0, le=100)

class TaskProgressUpdate(BaseModel):
    progress_pct: int = Field(..., ge=0, le=100)
    note: Optional[str] = None

class TaskBlockerReport(BaseModel):
    blocker_note: str

class TaskSubmit(BaseModel):
    submission_note: Optional[str] = None

class TaskReview(BaseModel):
    approved: bool
    review_note: Optional[str] = None

class TaskAssigneeAdd(BaseModel):
    user_id: int
    deadline: Optional[date] = None

class TaskOut(BaseModel):
    id: int
    work_assignment_id: int
    parent_task_id: Optional[int]
    title: str
    description: Optional[str]
    created_by_id: Optional[int]
    status: TaskStatus
    deadline: Optional[date]
    progress_pct: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
