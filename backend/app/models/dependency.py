import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from app.database import Base

class DependencyType(str, enum.Enum):
    task_task = "task_task"
    work_work = "work_work"
    project_project = "project_project"
    dataset = "dataset"       # from PS-02 official dataset

class Dependency(Base):
    __tablename__ = "dependencies"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, nullable=False)   # generic: task/work/project id
    target_id = Column(Integer, nullable=False)
    dep_type = Column(Enum(DependencyType), nullable=False, default=DependencyType.task_task)
    description = Column(Text, nullable=True)
    # PS-02 dataset columns (nullable for non-dataset deps)
    source_node = Column(String(500), nullable=True)   # node label from xlsx
    target_node = Column(String(500), nullable=True)
    weight = Column(String(100), nullable=True)
    is_confidential = Column(String(10), nullable=True)  # "yes"/"no" from dataset
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("ix_dependencies_source", "source_id", "dep_type"),
        Index("ix_dependencies_target", "target_id", "dep_type"),
    )
