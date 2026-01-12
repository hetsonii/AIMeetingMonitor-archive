from sqlalchemy import Column, Integer, String, Text, ForeignKey, text
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import TIMESTAMP

from .base import Base


class Media(Base):
    __tablename__ = "media"
    id = Column(Integer, primary_key=True)
    media_type = Column(String(50), nullable=False)
    meeting_id = Column(Integer, ForeignKey("meetings.id", ondelete="CASCADE"))
    file_path = Column(Text, nullable=False)
    created = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))

    meeting = relationship("Meeting", back_populates="media")