import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, Date, Boolean
from sqlalchemy.orm import relationship
from app.database import Base

class WorkStatus(str, enum.Enum):
    draft = "draft"
    published = "published"
    accepted = "accepted"
    rejected = "rejected"
    in_progress = "in_progress"
    pending_review = "pending_review"
    completed = "completed"
    cancelled = "cancelled"
    clarification_requested = "clarification_requested"

class WorkAssignment(Base):
    __tablename__ = "work_assignments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    assigned_to_leader_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    assigned_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(Enum(WorkStatus), nullable=False, default=WorkStatus.draft)
    deadline = Column(Date, nullable=True)
    priority = Column(String(50), nullable=True, default="medium")
    rejection_reason = Column(Text, nullable=True)
    clarification_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    project = relationship("Project", back_populates="work_assignments")
    assigned_leader = relationship("User", foreign_keys=[assigned_to_leader_id])
    assigned_by = relationship("User", foreign_keys=[assigned_by_id])
    tasks = relationship("Task", back_populates="work_assignment", cascade="all, delete-orphan")
    documents = relationship("WorkDocument", back_populates="work_assignment", cascade="all, delete-orphan")

class WorkDocument(Base):
    __tablename__ = "work_documents"

    id = Column(Integer, primary_key=True, index=True)
    work_assignment_id = Column(Integer, ForeignKey("work_assignments.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(500), nullable=False)
    filepath = Column(String(1000), nullable=False)
    uploaded_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    file_size = Column(Integer, nullable=True)
    mime_type = Column(String(100), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    work_assignment = relationship("WorkAssignment", back_populates="documents")
    uploaded_by = relationship("User", foreign_keys=[uploaded_by_id])
