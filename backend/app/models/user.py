from sqlalchemy import Column, Integer, String, Text, ForeignKey, text
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import TIMESTAMP

from .base import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    username = Column(String(50), nullable=False)
    fullname = Column(String(255), nullable=False)
    organization = Column(String(255))
    email = Column(String(255), unique=True, nullable=False)
    salt = Column(String(64), nullable=False)
    password = Column(String(64), nullable=False)
    created_at = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))
    updated_at = Column(TIMESTAMP(timezone=True), server_default=text("timezone('utc', now())"))
    state = Column(String(50), nullable=False)
    verification_token = Column(String(255))
    verification_token_expiry = Column(TIMESTAMP(timezone=True))
    reset_token = Column(String(255))
    reset_token_expiry = Column(TIMESTAMP(timezone=True))
    last_mail_sent = Column(TIMESTAMP(timezone=True))

    meetings_owned = relationship(
        "Meeting",
        back_populates="owner_user",
        cascade="all, delete-orphan",
        passive_deletes=True,
        foreign_keys="Meeting.owner",
    )

    security_questions = relationship(
        "SecurityQuestion",
        back_populates="user",
        cascade="all, delete-orphan"
    )
