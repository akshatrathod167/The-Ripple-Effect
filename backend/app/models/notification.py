import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, Boolean, JSON, Index
from sqlalchemy.orm import relationship
from app.database import Base

class NotificationType(str, enum.Enum):
    work_assigned = "work_assigned"
    work_accepted = "work_accepted"
    work_rejected = "work_rejected"
    task_assigned = "task_assigned"
    deadline_changed = "deadline_changed"
    task_overdue = "task_overdue"
    meeting_invited = "meeting_invited"
    meeting_changed = "meeting_changed"
    meeting_cancelled = "meeting_cancelled"
    decision_approved = "decision_approved"
    decision_reversed = "decision_reversed"
    deliverable_reviewed = "deliverable_reviewed"
    clarification_requested = "clarification_requested"
    blocker_reported = "blocker_reported"

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type = Column(Enum(NotificationType), nullable=False)
    title = Column(String(500), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    extra_data = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    read_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="notifications")

    __table_args__ = (
        Index("ix_notifications_user_unread", "user_id", "is_read"),
    )
