import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, Date, Table
from sqlalchemy.orm import relationship
from app.database import Base

class ProjectStatus(str, enum.Enum):
    draft = "draft"
    active = "active"
    on_hold = "on_hold"
    completed = "completed"
    cancelled = "cancelled"

# Many-to-many: project <-> department
project_departments = Table(
    "project_departments",
    Base.metadata,
    Column("project_id", Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("department_id", Integer, ForeignKey("departments.id", ondelete="CASCADE"), primary_key=True),
)

# Many-to-many: project <-> team leaders assigned
project_leaders = Table(
    "project_leaders",
    Base.metadata,
    Column("project_id", Integer, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True),
    Column("user_id", Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
)

class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    manager_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(Enum(ProjectStatus), nullable=False, default=ProjectStatus.draft)
    priority = Column(String(50), nullable=True, default="medium")
    category = Column(String(100), nullable=True, default="Operations")
    objectives = Column(Text, nullable=True)
    scope = Column(Text, nullable=True)
    requirements = Column(Text, nullable=True)
    instructions = Column(Text, nullable=True)
    deliverables = Column(Text, nullable=True)
    success_criteria = Column(Text, nullable=True)
    confidentiality = Column(String(50), nullable=True, default="Internal")
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    manager = relationship("User", back_populates="managed_projects", foreign_keys=[manager_id])
    departments = relationship("Department", secondary=project_departments)
    assigned_leaders = relationship("User", secondary=project_leaders)
    work_assignments = relationship("WorkAssignment", back_populates="project", cascade="all, delete-orphan")
