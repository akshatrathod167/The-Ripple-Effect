from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime

class TeamCreate(BaseModel):
    name: str
    department_id: int
    leader_id: Optional[int] = None
    description: Optional[str] = None

class TeamUpdate(BaseModel):
    name: Optional[str] = None
    leader_id: Optional[int] = None
    description: Optional[str] = None

class TeamMemberAdd(BaseModel):
    user_id: int

class TeamMemberBulkAdd(BaseModel):
    user_ids: List[int]

class TeamOut(BaseModel):
    id: int
    name: str
    department_id: int
    leader_id: Optional[int]
    description: Optional[str]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
