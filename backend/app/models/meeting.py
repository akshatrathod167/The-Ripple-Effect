import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, Boolean, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from app.database import Base

class MeetingStatus(str, enum.Enum):
    scheduled = "scheduled"
    cancelled = "cancelled"
    completed = "completed"

class ParticipantResponse(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    declined = "declined"

class Meeting(Base):
    __tablename__ = "meetings"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=True)
    organizer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(Enum(MeetingStatus), nullable=False, default=MeetingStatus.scheduled)
    scheduled_at = Column(DateTime(timezone=True), nullable=False)
    duration_minutes = Column(Integer, default=60, nullable=False)
    location = Column(String(500), nullable=True)
    meeting_link = Column(String(1000), nullable=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)
    cancel_reason = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    organizer = relationship("User", foreign_keys=[organizer_id])
    project = relationship("Project")
    participants = relationship("MeetingParticipant", back_populates="meeting", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_meetings_organizer", "organizer_id"),
        Index("ix_meetings_scheduled_at", "scheduled_at"),
    )

class MeetingParticipant(Base):
    __tablename__ = "meeting_participants"

    id = Column(Integer, primary_key=True, index=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    response = Column(Enum(ParticipantResponse), nullable=False, default=ParticipantResponse.pending)
    responded_at = Column(DateTime(timezone=True), nullable=True)

    meeting = relationship("Meeting", back_populates="participants")
    user = relationship("User")

    __table_args__ = (
        UniqueConstraint("meeting_id", "user_id", name="uq_meeting_participant"),
        Index("ix_meeting_participants_meeting", "meeting_id"),
        Index("ix_meeting_participants_user", "user_id"),
    )
