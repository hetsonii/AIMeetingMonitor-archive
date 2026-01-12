"""
Test configuration and fixtures for the AI Meeting Monitor application.
"""
import sys
from pathlib import Path
# Add the parent directory to Python path to access the app module
sys.path.insert(0, str(Path(__file__).parent.parent))
from unittest.mock import patch, MagicMock
import app.helpers.common
app.helpers.common.do_start = MagicMock(return_value=True)
app.helpers.common.do_stop = MagicMock(return_value=True)

import sqlalchemy.dialects.postgresql
from sqlalchemy import DateTime


import pytest
import tempfile
import os
from datetime import datetime, timezone






from app.web import create_app
from app.services.db import db
from app.models import User, Meeting, CalendarItem, Highlight, Participant, SecurityQuestion
from app.helpers.security import hash_password, add_hash_to_secqs

# Patch SQLAlchemy to be SQLite compatible for testing
from unittest.mock import patch


@pytest.fixture
def app():
    """Create and configure a test app."""
    # Create a temporary database file
    db_fd, db_path = tempfile.mkstemp()


        
    app = create_app({
        'TESTING': True,
        'SQLALCHEMY_DATABASE_URI': f'sqlite:///{db_path}',
        'SECRET_KEY': 'test-secret-key',
        'WTF_CSRF_ENABLED': False,
        "DEBUG": True
    })


    
    with app.app_context():
        # Patch server defaults for SQLite compatibility
        from app.models.user import User
        from app.models.meeting import Meeting
        from app.models.highlight import Highlight
        from app.models.participant import Participant
        from app.models.calendar_item import CalendarItem
        from app.models.media import Media
        
        # Remove server defaults that use PostgreSQL functions
        for table in db.metadata.tables.values():
            for column in table.columns:
                if column.server_default and hasattr(column.server_default, 'arg'):
                    if 'timezone' in str(column.server_default.arg):
                        column.server_default = None
        
        db.create_all()
        
    try:
        yield app
    finally:
        
        with app.app_context():
            db.session.remove()
            db.drop_all()
            db.engine.dispose()

        os.close(db_fd)
        os.unlink(db_path)


@pytest.fixture
def client(app):
    """Create a test client."""
    return app.test_client()



@pytest.fixture
def authenticated_user(app, client):
    """Create a test user and return authentication info."""
    with app.app_context():
        # Create test user
        salt, pwd_hash = hash_password("TestPassword123!")
        user = User(
            username="testuser",
            fullname="Test User",
            email="test@example.com",
            salt=salt,
            password=pwd_hash,
            state="active"
        )
        
        # Add security questions
        secqs = [
            {"question": "What is your favorite color?", "answer": "blue"},
            {"question": "What city were you born in?", "answer": "Tokyo"}
        ]
        add_hash_to_secqs(secqs)
        
        for q in secqs:
            user.security_questions.append(
                SecurityQuestion(
                    question=q["question"],
                    salt=q["salt"],
                    answer_hash=q["answer_hash"]
                )
            )
        
        db.session.add(user)
        db.session.commit()
        
        # Login the user
        response = client.post('/api/login_user', json={
            'email': 'test@example.com',
            'password': 'TestPassword123!'
        })
        
        assert response.status_code == 200
        
        return {
            'user': user,
            'client': client,
            'security_questions': [
                {"question": "What is your favorite color?", "answer": "blue"},
                {"question": "What city were you born in?", "answer": "Tokyo"}
            ]
        }


@pytest.fixture
def test_user_data():
    """Return test user data for registration."""
    return {
        'username': 'newuser',
        'fullname': 'New Test User',
        'email': 'newuser@example.com',
        'password': 'NewPassword123!',
        'secqs': [
            {"question": "What is your pet's name?", "answer": "fluffy"},
            {"question": "What is your mother's maiden name?", "answer": "smith"}
        ]
    }


@pytest.fixture
def test_meeting_data():
    """Return test meeting data."""
    return {
        'title': 'Test Meeting',
        'description': 'A test meeting for API testing',
        'link': 'https://zoom.us/j/123456789',
        'start_time': '2024-12-01T10:00:00',
        'end_time': '2024-12-01T11:00:00',
        'add_to_calendar': True
    }

@pytest.fixture
def meeting_populated(app, authenticated_user):
    salt, pwd_hash = hash_password("TestPassword123!")
    user = authenticated_user['user']
    # Add security questions
    meeting1 = Meeting(
        owner_user=user,
        link="https://meet.example.com/alpha",
        title="Meeting Name",
        description="Description",
        start_time=datetime.fromisoformat("2025-10-23 17:58:08.863638-03"),
        end_time=datetime.fromisoformat("2025-10-23 18:58:08.863638-03"),
        created_at=datetime.fromisoformat("2025-10-22 17:58:08.863638-03"),
        updated_at=datetime.fromisoformat("2025-10-22 17:58:08.863638-03"),
        bot_join_time="00:00:05",
        bot_leave_time="00:55:00",
        transcript="Transcript",
        summary="Summary",
        state="completed"
    )

    meeting2 = Meeting(
        owner_user=user,
        link="https://meet.example.com/alpha",
        title="Meeting Name2",
        description="Description2",
        start_time=datetime.fromisoformat("2025-12-20 17:58:08.863638-03"),
        end_time=datetime.fromisoformat("2025-12-20 18:58:08.863638-03"),
        created_at=datetime.fromisoformat("2025-10-23 17:58:08.863638-03"),
        updated_at=datetime.fromisoformat("2025-10-23 17:58:08.863638-03"),
        bot_join_time=None,
        bot_leave_time=None,
        transcript=None,
        summary=None,
        state="scheduled",
    )

    meeting3 = Meeting(
        owner_user=user,
        link="https://meet.example.com/alpha",
        title="Meeting Name3",
        description="Description3",
        start_time=datetime.fromisoformat("2025-12-21 17:58:08.863638-03"),
        end_time=datetime.fromisoformat("2025-12-21 18:58:08.863638-03"),
        created_at=datetime.fromisoformat("2025-10-23 17:58:08.863638-03"),
        updated_at=datetime.fromisoformat("2025-10-23 17:58:08.863638-03"),
        bot_join_time=None,
        bot_leave_time=None,
        transcript=None,
        summary=None,
        state="scheduled",
    )

    # participants for meeting1 (meeting_id 10 in SQL)
    p1 = Participant(
        name="s",
        joined_at="00:00:00",
        left_at="00:55:00",
        participation_percent=70,
        role="engineer",
        small_summary="Small summary",
        meeting=meeting1,
    )

    p2 = Participant(
        name="CK",
        joined_at="00:00:00",
        left_at="00:55:00",
        participation_percent=70,
        role="engineer",
        small_summary="Small summary2",
        meeting=meeting1,
    )

    # highlights for meeting1
    h1 = Highlight(
        highlight_type="action_item",
        highlight_time=datetime.fromisoformat("2025-12-21 17:58:08.863638-03"),
        meeting=meeting1,
        transcript_from="10",
        transcript_to="50",
        summary_from="10",
        summary_to="50",
        description="Description1 action item",
    )

    h2 = Highlight(
        highlight_type="decision",
        highlight_time=None,
        meeting=meeting1,
        transcript_from="10",
        transcript_to="50",
        summary_from="10",
        summary_to="50",
        description="Description1 decision",
    )

    h3 = Highlight(
        highlight_type="action_item",
        highlight_time=datetime.fromisoformat("2025-12-22 17:58:08.863638-03"),
        meeting=meeting1,
        transcript_from="10",
        transcript_to="50",
        summary_from="10",
        summary_to="50",
        description="Description2 action item",
    )

    # link highlight_participants (many-to-many)
    # SQL:
    # (10,1), (11,1), (10,2), (10,3), (11,3)
    # means:
    #   p1 -> h1
    #   p2 -> h1
    #   p1 -> h2
    #   p1 -> h3
    #   p2 -> h3
    #
    # We model that by appending Participant objects to each Highlight's .participants list

    h1.participants.extend([p1, p2])
    h2.participants.extend([p1])
    h3.participants.extend([p1, p2])

    # Now add everything to the session
    db.session.add_all([
        user,          # if not already persistent
        meeting1,
        meeting2,
        meeting3,
        p1,
        p2,
        h1,
        h2,
        h3,
    ])

    db.session.commit()
    return True
