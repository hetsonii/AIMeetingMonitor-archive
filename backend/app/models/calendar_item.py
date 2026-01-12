from sqlalchemy import Column, Integer, String, ForeignKey, text
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import TIMESTAMP

from .base import Base


class CalendarItem(Base):
    __tablename__ = "calendar_items"
    id = Column(Integer, primary_key=True)
    item_type = Column(String(50), nullable=False)
    meeting_id = Column(Integer, ForeignKey("meetings.id", ondelete="CASCADE"))
    highlight_id = Column(Integer, ForeignKey("highlights.id", ondelete="CASCADE"))
    created_at = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))
    updated_at = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))

    meeting = relationship("Meeting", back_populates="calendar_item")
    highlight = relationship("Highlight")