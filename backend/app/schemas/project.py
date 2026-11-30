from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import date, datetime
from app.models.project import ProjectStatus

class ProjectCreate(BaseModel):
    title: str
    description: Optional[str] = None
    objectives: Optional[str] = None
    scope: Optional[str] = None
    requirements: Optional[str] = None
    category: Optional[str] = "Operations"
    priority: Optional[str] = "medium"
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    department_ids: List[int] = []
    team_ids: List[int] = []
    leader_ids: List[int] = []
    instructions: Optional[str] = None
    deliverables: Optional[str] = None
    success_criteria: Optional[str] = None
    confidentiality: Optional[str] = "Internal"
    team_deadlines: Optional[Dict[str, str]] = None
    publish: bool = True

class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    objectives: Optional[str] = None
    scope: Optional[str] = None
    requirements: Optional[str] = None
    category: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[ProjectStatus] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    department_ids: Optional[List[int]] = None
    team_ids: Optional[List[int]] = None
    leader_ids: Optional[List[int]] = None
    instructions: Optional[str] = None
    deliverables: Optional[str] = None
    publish: Optional[bool] = None

class ProjectOut(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    manager_id: Optional[int] = None
    status: ProjectStatus
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    created_at: datetime
    priority: Optional[str] = "medium"
    category: Optional[str] = "Operations"
    objectives: Optional[str] = None
    scope: Optional[str] = None
    requirements: Optional[str] = None
    instructions: Optional[str] = None
    deliverables: Optional[str] = None
    success_criteria: Optional[str] = None
    confidentiality: Optional[str] = "Internal"
    departments_count: Optional[int] = 0
    leaders_count: Optional[int] = 0
    work_assignments_count: Optional[int] = 0

    model_config = ConfigDict(from_attributes=True)

class ProjectActivityItem(BaseModel):
    id: int
    action: str
    actor_name: str
    details: str
    timestamp: str

class ProjectTeamProgress(BaseModel):
    name: str
    progress_pct: int
    tasks_count: int
    completed_count: int
    leader_name: Optional[str] = None

class ProjectOverviewOut(BaseModel):
    project_id: int
    title: str
    status: str
    priority: str
    overall_progress: int
    total_teams: int
    total_leaders: int
    total_employees: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    blocked_tasks: int
    overdue_tasks: int
    progress_by_team: List[ProjectTeamProgress]
    progress_by_leader: List[ProjectTeamProgress]
    task_status_distribution: Dict[str, int]
    activities: List[ProjectActivityItem]
