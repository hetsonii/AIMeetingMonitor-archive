from sqlalchemy import Column, Double, Float, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship

from .base import Base, highlight_participants

class Participant(Base):
    __tablename__ = "participants"
    id = Column(Integer, primary_key=True)
    meeting_id = Column(Integer, ForeignKey("meetings.id", ondelete="CASCADE"))
    name = Column(String(255), nullable=False)
    joined_at = Column(String(255))
    left_at = Column(String(255))
    participation_percent = Column(Double)
    role = Column(String(255))
    small_summary = Column(Text)

    meeting = relationship("Meeting", back_populates="participants")
    highlights = relationship("Highlight", secondary=highlight_participants, back_populates="participants")