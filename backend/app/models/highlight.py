from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import TIMESTAMP

from .base import Base, highlight_participants


class Highlight(Base):
    __tablename__ = "highlights"
    id = Column(Integer, primary_key=True)
    highlight_type = Column(String(50), nullable=False)
    highlight_time = Column(TIMESTAMP(timezone=True))
    meeting_id = Column(Integer, ForeignKey("meetings.id", ondelete="CASCADE"))
    transcript_from = Column(String(255))
    transcript_to = Column(String(255))
    summary_from = Column(String(255))
    summary_to = Column(String(255))
    description = Column(Text, nullable=False)
    status = Column(String(32), nullable=True, default="open")
    priority = Column(String(32), nullable=True, default="normal")
    meeting = relationship("Meeting", back_populates="highlights")
    participants = relationship("Participant", secondary=highlight_participants, back_populates="highlights")
    calendar_item = relationship("CalendarItem", back_populates="highlight", cascade="all, delete-orphan", passive_deletes=True, uselist=False)
