from sqlalchemy import (
    Column, Integer, String, Text, ForeignKey, Table, create_engine, text, UniqueConstraint
)
from sqlalchemy.orm import declarative_base, relationship, Session, joinedload
from sqlalchemy.dialects.postgresql import TIMESTAMP

Base = declarative_base()

# Association table for many-to-many relationship between highlights and participants
highlight_participants = Table(
    "highlight_participants",
    Base.metadata,
    Column("participant_id", ForeignKey("participants.id", ondelete="CASCADE"), primary_key=True),
    Column("highlight_id", ForeignKey("highlights.id", ondelete="CASCADE"), primary_key=True),
)