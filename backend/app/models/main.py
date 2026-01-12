#!/usr/bin/env python3
"""
Interactive Python session for database models.

Usage:
    python3 -i app/models/main.py

This will start an interactive Python session with all models and a database session ready to use.

Available objects:
    - session: SQLAlchemy Session for database queries
    - User, SecurityQuestion, Meeting, Participant, Media, Highlight, CalendarItem: Model classes
    - Base: SQLAlchemy declarative base
    - db: Database module with utility functions

Example queries:
    # Get all users
    users = session.query(User).all()
    
    # Get a specific user by ID
    user = session.query(User).filter_by(id=1).first()
    
    # Get all meetings
    meetings = session.query(Meeting).all()
    
    # Create a new object
    new_user = User(username="test", email="test@example.com")
    session.add(new_user)
    session.commit()
    
    # Rollback changes
    session.rollback()
"""

import sys
import os
from pathlib import Path

# Add the backend directory to the Python path
backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

# Import constants
from app.constants import DATABASE_URL

# Import all models
from app.models import (
    Base,
    highlight_participants,
    User,
    SecurityQuestion,
    Meeting,
    Participant,
    Media,
    Highlight,
    CalendarItem,
)

# Import database utilities
from app.services import db

# Create engine and session
engine = create_engine(DATABASE_URL, echo=False)
session = Session(engine)

print("=" * 70)
print("AI Meeting Monitor - Interactive Database Session")
print("=" * 70)
print(f"\nConnected to database: {DATABASE_URL}")
print("\nAvailable models:")
print("  - User")
print("  - SecurityQuestion")
print("  - Meeting")
print("  - Participant")
print("  - Media")
print("  - Highlight")
print("  - CalendarItem")
print("\nDatabase session: session")
print("\nExample usage:")
print("  >>> users = session.query(User).all()")
print("  >>> user = session.query(User).filter_by(id=1).first()")
print("  >>> meetings = session.query(Meeting).all()")
print("\nDon't forget to commit changes:")
print("  >>> session.commit()")
print("\nOr rollback:")
print("  >>> session.rollback()")
print("\n" + "=" * 70 + "\n")
