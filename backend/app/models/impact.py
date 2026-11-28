import enum
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Enum, JSON, Index
from sqlalchemy.orm import relationship
from app.database import Base

class ImpactLevel(str, enum.Enum):
    direct = "direct"
    indirect = "indirect"

class ImpactRecord(Base):
    __tablename__ = "impact_records"

    id = Column(Integer, primary_key=True, index=True)
    decision_id = Column(Integer, ForeignKey("decisions.id", ondelete="CASCADE"), nullable=False)
    affected_node = Column(String(500), nullable=False)
    impact_level = Column(Enum(ImpactLevel), nullable=False)
    dependency_path = Column(JSON, nullable=True)   # list of node labels
    responsible_employee = Column(String(255), nullable=True)
    responsible_leader = Column(String(255), nullable=True)
    is_confidential = Column(String(10), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    decision = relationship("Decision", back_populates="impact_records")

    __table_args__ = (
        Index("ix_impact_records_decision", "decision_id"),
    )
