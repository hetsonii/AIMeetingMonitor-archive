from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship

from .base import Base


class SecurityQuestion(Base):
    __tablename__ = "security_questions"
    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"))
    question = Column(Text, nullable=False)
    salt = Column(String(64), nullable=False)
    answer_hash = Column(String(64), nullable=False)

    user = relationship("User", back_populates="security_questions")