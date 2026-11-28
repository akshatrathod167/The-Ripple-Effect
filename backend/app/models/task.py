import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, Date, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from app.database import Base

class TaskStatus(str, enum.Enum):
    pending = "pending"
    acknowledged = "acknowledged"
    in_progress = "in_progress"
    blocked = "blocked"
    pending_review = "pending_review"
    corrections_needed = "corrections_needed"
    completed = "completed"
    cancelled = "cancelled"

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    work_assignment_id = Column(Integer, ForeignKey("work_assignments.id", ondelete="CASCADE"), nullable=False)
    parent_task_id = Column(Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(Enum(TaskStatus), nullable=False, default=TaskStatus.pending)
    deadline = Column(Date, nullable=True)
    progress_pct = Column(Integer, default=0, nullable=False)
    blocker_note = Column(Text, nullable=True)
    submission_note = Column(Text, nullable=True)
    review_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    work_assignment = relationship("WorkAssignment", back_populates="tasks")
    parent_task = relationship("Task", remote_side="Task.id", back_populates="subtasks")
    subtasks = relationship("Task", back_populates="parent_task")
    assignees = relationship("TaskAssignee", back_populates="task", cascade="all, delete-orphan")
    created_by = relationship("User", foreign_keys=[created_by_id])

    __table_args__ = (
        Index("ix_tasks_work_assignment", "work_assignment_id"),
        Index("ix_tasks_status", "status"),
    )

class TaskAssignee(Base):
    __tablename__ = "task_assignees"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    deadline = Column(Date, nullable=True)

    task = relationship("Task", back_populates="assignees")
    user = relationship("User")

    __table_args__ = (
        UniqueConstraint("task_id", "user_id", name="uq_task_assignee"),
        Index("ix_task_assignees_task", "task_id"),
        Index("ix_task_assignees_user", "user_id"),
    )
