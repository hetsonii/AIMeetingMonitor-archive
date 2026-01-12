from sqlalchemy import Column, Float, Integer, String, Text, ForeignKey, text, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import TIMESTAMP

from .base import Base


class Meeting(Base):
    __tablename__ = "meetings"
    id = Column(Integer, primary_key=True)

    owner = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    link = Column(Text, nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    start_time = Column(TIMESTAMP(timezone=True))
    end_time = Column(TIMESTAMP(timezone=True))
    created_at = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))
    updated_at = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))
    bot_join_time = Column(String(255))
    bot_leave_time = Column(String(255))
    transcript = Column(Text)
    summary = Column(Text)
    state = Column(String(50), nullable=False)
    user_override_join = Column(Boolean, default=False)
    recording_session_id = Column(String(255))
    sentiment = Column(String(50), nullable=True)
    sentiment_score = Column(Float, nullable=True)
    owner_user = relationship(
        "User",
        back_populates="meetings_owned",
        foreign_keys=[owner],
    )

    participants = relationship("Participant", back_populates="meeting", cascade="all, delete-orphan", passive_deletes=True)
    media = relationship("Media", back_populates="meeting", cascade="all, delete-orphan", passive_deletes=True)
    highlights = relationship("Highlight", back_populates="meeting", cascade="all, delete-orphan", passive_deletes=True)
    calendar_item = relationship("CalendarItem", back_populates="meeting", cascade="all, delete-orphan", passive_deletes=True, uselist=False)
