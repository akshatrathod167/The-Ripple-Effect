from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import date, datetime
from app.models.project import ProjectStatus

class ProjectCreate(BaseModel):
    title: str
    description: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    department_ids: List[int] = []
    leader_ids: List[int] = []

class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[ProjectStatus] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    department_ids: Optional[List[int]] = None
    leader_ids: Optional[List[int]] = None

class ProjectOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    manager_id: Optional[int]
    status: ProjectStatus
    start_date: Optional[date]
    end_date: Optional[date]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
