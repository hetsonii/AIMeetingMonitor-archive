"""
Test suite for meeting management API endpoints.
"""
import pytest
from datetime import datetime, timezone, timedelta

from app.models import User, Meeting, CalendarItem
from app.services.db import db
from app.helpers.response import ensure_aware_utc


class TestMeetingAPI:
    """Test cases for meeting management endpoints."""

    def test_add_meeting_success(self, authenticated_user, app, test_meeting_data):
        """Test successful meeting creation."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/add_meeting', json=test_meeting_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'meeting_id' in data
            
            # Verify meeting was created in database
            meeting = db.session.query(Meeting).filter_by(id=data['meeting_id']).first()
            assert meeting is not None
            assert meeting.title == test_meeting_data['title']
            assert meeting.state == 'scheduled'
            
            # Verify calendar item was created
            calendar_item = db.session.query(CalendarItem).filter_by(meeting_id=meeting.id).first()
            assert calendar_item is not None

    def test_add_meeting_without_calendar(self, authenticated_user, app):
        """Test meeting creation without adding to calendar."""
        client = authenticated_user['client']
        
        with app.app_context():
            meeting_data = {
                'title': 'Test Meeting',
                'description': 'A test meeting',
                'link': 'https://zoom.us/j/123456789',
                'start_time': '2024-12-01T10:00:00',
                'end_time': '2024-12-01T11:00:00',
                'add_to_calendar': False
            }
            
            response = client.post('/api/add_meeting', json=meeting_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify no calendar item was created
            meeting = db.session.query(Meeting).filter_by(id=data['meeting_id']).first()
            calendar_item = db.session.query(CalendarItem).filter_by(meeting_id=meeting.id).first()
            assert calendar_item is None

    def test_add_meeting_invalid_time_range(self, authenticated_user, app):
        """Test meeting creation with invalid time range."""
        client = authenticated_user['client']
        
        with app.app_context():
            meeting_data = {
                'title': 'Test Meeting',
                'description': 'A test meeting',
                'link': 'https://zoom.us/j/123456789',
                'start_time': '2024-12-01T11:00:00',  # After end time
                'end_time': '2024-12-01T10:00:00',
                'add_to_calendar': False
            }
            
            response = client.post('/api/add_meeting', json=meeting_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_add_meeting_unauthenticated(self, client, test_meeting_data):
        """Test meeting creation without authentication."""
        response = client.post('/api/add_meeting', json=test_meeting_data)
        
        assert response.status_code == 401

    def test_get_meetings_success(self, authenticated_user, app):
        """Test getting meetings for authenticated user."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create test meetings
            meeting1 = Meeting(
                owner_user=user,
                title="Meeting 1",
                description="First meeting",
                link="https://zoom.us/j/111",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            meeting2 = Meeting(
                owner_user=user,
                title="Meeting 2",
                description="Second meeting",
                link="https://zoom.us/j/222",
                start_time=datetime(2024, 12, 2, 10, 0),
                end_time=datetime(2024, 12, 2, 11, 0),
                state='completed'
            )
            
            db.session.add_all([meeting1, meeting2])
            db.session.commit()
            
            response = client.get('/api/get_meetings')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert len(data['meetings']) == 2

    def test_get_meetings_by_id_success(self, authenticated_user, app):
        """Test getting meetings for authenticated user."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create test meetings
            meeting1 = Meeting(
                owner_user=user,
                title="Meeting 1",
                description="First meeting",
                link="https://zoom.us/j/111",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add_all([meeting1])
            db.session.commit()
            
            response = client.get('/api/get_meetings', query_string={'id': meeting1.id})
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert len(data['meetings']) == 1
            assert data['meetings'][0]['title'] == meeting1.title

    def test_get_meetings_empty(self, authenticated_user, app):
        """Test getting meetings when user has no meetings."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/get_meetings')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert len(data['meetings']) == 0

    def test_get_meetings_unauthenticated(self, client):
        """Test getting meetings without authentication."""
        response = client.get('/api/get_meetings')
        
        assert response.status_code == 401

    def test_delete_meeting_success(self, authenticated_user, app):
        """Test successful meeting deletion."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create test meeting
            meeting = Meeting(
                owner_user=user,
                title="Meeting to Delete",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.post('/api/delete_meeting', json={
                'id': meeting.id
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify meeting was deleted
            deleted_meeting = db.session.query(Meeting).filter_by(id=meeting.id).first()
            assert deleted_meeting is None

    def test_delete_meeting_not_found(self, authenticated_user, app):
        """Test deleting non-existent meeting."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/delete_meeting', json={
                'id': 99999  # Non-existent ID
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_delete_meeting_not_owner(self, authenticated_user, app):
        """Test deleting meeting not owned by user."""
        client = authenticated_user['client']
        
        with app.app_context():
            # Create another user and their meeting
            from app.helpers.security import hash_password
            salt, pwd_hash = hash_password("OtherPassword123!")
            other_user = User(
                username="otheruser",
                fullname="Other User",
                email="other@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            db.session.add(other_user)
            db.session.commit()
            
            meeting = Meeting(
                owner_user=other_user,
                title="Other's Meeting",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.post('/api/delete_meeting', json={
                'id': meeting.id
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_delete_meeting_busy(self, authenticated_user, app):
        """Test deleting meeting that is not in scheduled state."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create meeting in 'running' state
            meeting = Meeting(
                owner_user=user,
                title="Running Meeting",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='in_progress'  # Not scheduled
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.post('/api/delete_meeting', json={
                'id': meeting.id
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_delete_meeting_unauthenticated(self, client):
        """Test deleting meeting without authentication."""
        response = client.post('/api/delete_meeting', json={
            'id': 1
        })
        
        assert response.status_code == 401

    def test_update_meeting_success(self, authenticated_user, app):
        """Test successful meeting update."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create test meeting
            meeting = Meeting(
                owner_user=user,
                title="Original Title",
                description="Original description",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            update_data = {
                'id': meeting.id,
                'title': 'Updated Title',
                'description': 'Updated description',
                'link': 'https://zoom.us/j/456'
            }
            
            response = client.post('/api/update_meeting', json=update_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify meeting was updated
            db.session.refresh(meeting)
            assert meeting.title == 'Updated Title'
            assert meeting.description == 'Updated description'
            assert meeting.link == 'https://zoom.us/j/456'

    def test_update_meeting_with_time(self, authenticated_user, app):
        """Test meeting update with time changes."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create test meeting
            meeting = Meeting(
                owner_user=user,
                title="Meeting to Update",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            update_data = {
                'id': meeting.id,
                'start_time': '2024-12-01T14:00:00',
                'end_time': '2024-12-01T15:00:00'
            }
            
            response = client.post('/api/update_meeting', json=update_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_update_meeting_invalid_time_range(self, authenticated_user, app):
        """Test meeting update with invalid time range."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create test meeting
            meeting = Meeting(
                owner_user=user,
                title="Meeting to Update",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            update_data = {
                'id': meeting.id,
                'start_time': '2024-12-01T15:00:00',  # After end time
                'end_time': '2024-12-01T14:00:00'
            }
            
            response = client.post('/api/update_meeting', json=update_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_meeting_not_found(self, authenticated_user, app):
        """Test updating non-existent meeting."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/update_meeting', json={
                'id': 99999,  # Non-existent ID
                'title': 'Updated Title'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_meeting_not_owner(self, authenticated_user, app):
        """Test updating meeting not owned by user."""
        client = authenticated_user['client']
        
        with app.app_context():
            # Create another user and their meeting
            from app.helpers.security import hash_password
            salt, pwd_hash = hash_password("OtherPassword123!")
            other_user = User(
                username="otheruser",
                fullname="Other User",
                email="other@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            db.session.add(other_user)
            db.session.commit()
            
            meeting = Meeting(
                owner_user=other_user,
                title="Other's Meeting",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.post('/api/update_meeting', json={
                'id': meeting.id,
                'title': 'Updated Title'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_meeting_busy(self, authenticated_user, app):
        """Test updating meeting that is not in scheduled state."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create meeting in 'running' state
            meeting = Meeting(
                owner_user=user,
                title="Running Meeting",
                description="Test meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='in_progress'  # Not scheduled
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.post('/api/update_meeting', json={
                'id': meeting.id,
                'title': 'Updated Title'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_meeting_unauthenticated(self, client):
        """Test updating meeting without authentication."""
        response = client.post('/api/update_meeting', json={
            'id': 1,
            'title': 'Updated Title'
        })
        
        assert response.status_code == 401
    
    def test_get_stats(self, app, client, authenticated_user, meeting_populated):
        """Test getting meeting statistics."""
        
        with app.app_context():
            response = client.get('/api/get_stats')
            
            assert response.status_code == 200
            data = response.get_json()
            assert 'highlights' in data
            assert data['highlights']['action_item'] == 2
            assert data['highlights']['decision'] == 1
            assert data['total_meetings'] == 3
            assert data['success'] is True

    def test_get_stats_with_date_filter(self, authenticated_user, app):
        """Test getting stats with date range filter."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create meetings in different date ranges
            meeting1 = Meeting(
                owner_user=user,
                title="Old Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime(2024, 1, 1, 10, 0),
                end_time=datetime(2024, 1, 1, 11, 0),
                state='scheduled'
            )
            meeting2 = Meeting(
                owner_user=user,
                title="Recent Meeting",
                link="https://zoom.us/j/222",
                start_time=datetime.now(timezone.utc) - timedelta(days=2),
                end_time=datetime.now(timezone.utc) - timedelta(days=2, hours=-1),
                state='scheduled'
            )
            db.session.add_all([meeting1, meeting2])
            db.session.commit()
            
            # Test with days filter
            response = client.get('/api/get_stats?days=7')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['total_meetings'] >= 1

    def test_join_meeting_success(self, authenticated_user, app):
        """Test joining a meeting."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            meeting = Meeting(
                owner_user=user,
                title="Meeting to Join",
                link="https://discord.com/channels/123/456",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.get(f'/api/join_meeting?id={meeting.id}')
            assert response.status_code == 200
            data = response.get_json()
            print(data)
            # May fail if bot not running, but should return proper response structure
            assert 'success' in data

    def test_join_meeting_not_found(self, authenticated_user, app):
        """Test joining non-existent meeting."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/join_meeting?id=99999')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_leave_meeting_success(self, authenticated_user, app):
        """Test leaving a meeting."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            meeting = Meeting(
                owner_user=user,
                title="Meeting to Leave",
                link="https://discord.com/channels/123/456",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='in_progress'
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.get(f'/api/leave_meeting?id={meeting.id}')
            
            assert response.status_code == 200
            data = response.get_json()
            assert 'success' in data

    def test_leave_meeting_not_found(self, authenticated_user, app):
        """Test leaving non-existent meeting."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/leave_meeting?id=99999')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_get_meetings_with_state_filter(self, authenticated_user, app):
        """Test getting meetings filtered by state."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            meeting1 = Meeting(
                owner_user=user,
                title="Scheduled Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            meeting2 = Meeting(
                owner_user=user,
                title="In Progress Meeting",
                link="https://zoom.us/j/222",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='in_progress'
            )
            db.session.add_all([meeting1, meeting2])
            db.session.commit()
            
            response = client.get('/api/get_meetings?type=scheduled')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            scheduled_meetings = [m for m in data['meetings'] if m['state'] == 'scheduled']
            assert len(scheduled_meetings) >= 1

    def test_get_meetings_with_date_range(self, authenticated_user, app):
        """Test getting meetings with date range filter."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            start_date = datetime(2024, 12, 1, 0, 0)
            end_date = datetime(2024, 12, 31, 23, 59)
            
            meeting1 = Meeting(
                owner_user=user,
                title="December Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime(2024, 12, 15, 10, 0),
                end_time=datetime(2024, 12, 15, 11, 0),
                state='scheduled'
            )
            meeting2 = Meeting(
                owner_user=user,
                title="January Meeting",
                link="https://zoom.us/j/222",
                start_time=datetime(2025, 1, 15, 10, 0),
                end_time=datetime(2025, 1, 15, 11, 0),
                state='scheduled'
            )
            db.session.add_all([meeting1, meeting2])
            db.session.commit()
            
            response = client.get(
                f'/api/get_meetings?start_date={start_date.isoformat()}&end_date={end_date.isoformat()}'
            )
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_get_meeting_not_owner(self, authenticated_user, app):
        """Test getting meeting owned by another user."""
        client = authenticated_user['client']
        
        with app.app_context():
            # Create another user and their meeting
            from app.helpers.security import hash_password
            salt, pwd_hash = hash_password("OtherPassword123!")
            other_user = User(
                username="otheruser",
                fullname="Other User",
                email="other@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            db.session.add(other_user)
            db.session.commit()
            
            meeting = Meeting(
                owner_user=other_user,
                title="Other's Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime(2024, 12, 1, 10, 0),
                end_time=datetime(2024, 12, 1, 11, 0),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            # Try to get specific meeting by ID
            response = client.get(f'/api/get_meetings?id={meeting.id}')
            
            assert response.status_code == 400
            data = response.get_json()
            # Should return empty or error since user doesn't own it
            assert data['success'] is False and data['error'] == "MEETING_NOT_FOUND"

    def test_dashboard_summary(self, authenticated_user, app):
        """Test dashboard summary endpoint."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            # Create meetings with highlights
            meeting = Meeting(
                owner_user=user,
                title="Dashboard Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled',
                summary="Test summary"
            )
            db.session.add(meeting)
            db.session.commit()
            
            # Add highlights
            action = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Test action item",
                highlight_time=datetime.now(timezone.utc) + timedelta(days=2)
            )
            decision = Highlight(
                meeting=meeting,
                highlight_type="decision",
                description="Test decision"
            )
            db.session.add_all([action, decision])
            db.session.commit()
            
            response = client.get('/api/dashboard')
            
            assert response.status_code == 200
            data = response.get_json()
            assert 'kpis' in data
            assert 'upcomingMeetings' in data
            assert 'recentHighlights' in data
            assert 'recentSummaries' in data
            # Check that highlights are properly grouped by type
            if 'action_item' in data['recentHighlights']:
                assert isinstance(data['recentHighlights']['action_item'], list)
            if 'decision' in data['recentHighlights']:
                assert isinstance(data['recentHighlights']['decision'], list)

    def test_get_highlights(self, authenticated_user, app):
        """Test getting highlights feed."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Highlight Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            highlight = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Test highlight"
            )
            db.session.add(highlight)
            db.session.commit()
            
            response = client.get('/api/get_highlights?n=10')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'highlights' in data

    def test_add_highlight(self, authenticated_user, app):
        """Test adding a new highlight."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            highlight_data = {
                "meeting_id": meeting.id,
                "highlight_type": "action_item",
                "description": "New action item",
                "highlight_time": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
            }
            
            response = client.post('/api/add_highlight', json=highlight_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'highlight' in data

    def test_add_highlight_missing_meeting_id(self, authenticated_user, app):
        """Test adding highlight without meeting_id."""
        client = authenticated_user['client']
        
        with app.app_context():
            highlight_data = {
                "highlight_type": "action_item",
                "description": "New action item"
            }
            
            response = client.post('/api/add_highlight', json=highlight_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_highlight(self, authenticated_user, app):
        """Test updating an existing highlight."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            highlight = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Original description"
            )
            db.session.add(highlight)
            db.session.commit()
            
            update_data = {
                "id": highlight.id,
                "description": "Updated description",
                "status": "in_progress"
            }
            
            response = client.post('/api/update_highlight', json=update_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['highlight']['description'] == "Updated description"

    def test_update_highlight_not_found(self, authenticated_user, app):
        """Test updating non-existent highlight."""
        client = authenticated_user['client']
        
        with app.app_context():
            update_data = {
                "id": 99999,
                "description": "Updated description"
            }
            
            response = client.post('/api/update_highlight', json=update_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_delete_highlight(self, authenticated_user, app):
        """Test deleting a highlight."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            highlight = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Highlight to delete"
            )
            db.session.add(highlight)
            db.session.commit()
            
            response = client.post('/api/delete_highlight', json={"id": highlight.id})
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_delete_highlight_not_found(self, authenticated_user, app):
        """Test deleting non-existent highlight."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/delete_highlight', json={"id": 99999})
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_action_status(self, authenticated_user, app):
        """Test updating action item status."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            action = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Action to update"
            )
            db.session.add(action)
            db.session.commit()
            
            response = client.post('/api/update_highlight', json={"id": action.id, "status": "done"})
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['highlight']['status'] == "done"
            assert data['highlight']['highlight_type'] == "action_item"

    def test_update_action_status_invalid(self, authenticated_user, app):
        """Test updating action with invalid status - API accepts any status value."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            action = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Action to update"
            )
            db.session.add(action)
            db.session.commit()
            
            # API currently accepts any status value without validation
            response = client.post('/api/update_highlight', json={"id": action.id, "status": "invalid_status"})
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['highlight']['status'] == "invalid_status"

    def test_update_action_not_found(self, authenticated_user, app):
        """Test updating non-existent action."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.put('/api/highlights/99999', json={"status": "done"})
            
            assert response.status_code == 404
            data = response.get_json()
            assert data['success'] is False

    def test_list_all_actions_unauthenticated(self, client):
        """Test listing actions without authentication."""
        response = client.get('/api/highlights?type=action_item')
        assert response.status_code == 401

    def test_list_all_decisions_unauthenticated(self, client):
        """Test listing decisions without authentication."""
        response = client.get('/api/highlights?type=decision')
        assert response.status_code == 401

    def test_join_meeting_missing_id(self, authenticated_user, app):
        """Test joining meeting without ID parameter."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/join_meeting')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_leave_meeting_missing_id(self, authenticated_user, app):
        """Test leaving meeting without ID parameter."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/leave_meeting')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_internal_meeting_analysis_success(self, authenticated_user, app):
        """Test complete meeting analysis submission."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            from app.models.participant import Participant
            
            app.config['SERVICE_TOKEN'] = 'test-service-token'
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='completed',
                recording_session_id='session_12345'
            )
            db.session.add(meeting)
            db.session.commit()
            payload = {
                 "recording_session_id": "session_12345",
                 "participants": [
                   {
                     "name": "p1",
                     "joined_at": "00:15:00",
                     "left_at": "01:00:00",
                     "small_summary": "Discussed backend tasks",
                     "participation_percent": 42.5,
                     "role": "Developer"
                   },
                   {
                     "name": "p2",
                     "joined_at": "00:30:00",
                     "left_at": "01:00:00",
                     "small_summary": "Worked on audio ingestion",
                     "participation_percent": 35.0,
                     "role": "AI Engineer"
                   },
                   {
                     "name": "p3",
                     "joined_at": "00:45:00",
                     "left_at": "01:00:00",
                     "small_summary": "Scrum updates",
                     "participation_percent": 22.5,
                     "role": "Scrum Master"
                   }
                 ],
                 "highlights": [
                     {
                     "type": "action_item",
                     "description": "Created tasks for feature. Assigned to x",
                     "highlight_time": "2025-12-01T14:40:00+04:00",
                     "transcript_from": '300',
                     "transcript_to": '330',
                     "summary_from": '30',
                     "summary_to": '60',
                     "status": "todo",
                     "priority": "P1",
                     "participants": ["p2", "p3"]
                   },
                   {
                     "type": "decision",
                     "description": "Decided on major milestones for Q1",
                     "highlight_time": "2025-12-01T14:15:30+00:00",
                     "transcript_from": '120',
                     "transcript_to": '240',
                     "summary_from": '0',
                     "summary_to": '30',
                     "status": "open",
                     "priority": "P2",
                     "participants": ["p1"]
                   },
                   
                 ],
                 "summary": "The team discussed major milestones, audio ingestion, and testing requirements.",
                 "transcript": "Full transcript text here...",
                 "sentiment": "positive",
                 "sentiment_score": 0.82
            }
            response = client.post('/api/internal/meeting_analysis',
                headers={'X-Service-Token': 'test-service-token'},
                json=payload)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify meeting was updated
            db.session.refresh(meeting)
            obj = {
                "recording_session_id": meeting.recording_session_id,
                "summary": meeting.summary,
                "transcript": meeting.transcript,
                "sentiment": meeting.sentiment,
                "sentiment_score": meeting.sentiment_score,
                "participants": sorted([
                    {
                        "name": p.name,
                        "joined_at": p.joined_at,
                        "left_at": p.left_at,
                        "small_summary": p.small_summary,
                        "participation_percent": p.participation_percent,
                        "role": p.role
                    } for p in meeting.participants
                ], key=lambda x: x['name']),
                "highlights": sorted([
                    {
                        "type": h.highlight_type,
                        "description": h.description,
                        "highlight_time": h.highlight_time,
                        "status": h.status,
                        "priority": h.priority,
                        "summary_from": h.summary_from,
                        "summary_to": h.summary_to,
                        "transcript_from": h.transcript_from,
                        "transcript_to": h.transcript_to,
                        "participants": sorted([part.name for part in h.participants])
                    } for h in meeting.highlights
                ], key=lambda x: x['description'])
            }
            for h in payload["highlights"]:
                h['highlight_time'] = datetime.fromisoformat(h['highlight_time']).replace(tzinfo=None)
            print(obj)
            print(payload)
            assert obj ==  payload   
            
            
            # Note: assigned_to and deadline fields are not in the Highlight model yet

    def test_mood_trend_success(self, authenticated_user, app):
        """Test mood trend endpoint with meetings."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            import json
            
            # Create meetings with sentiment data
            meeting1 = Meeting(
                owner_user=user,
                title="Happy Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime.now(timezone.utc) - timedelta(days=5),
                end_time=datetime.now(timezone.utc) - timedelta(days=5, hours=-1),
                state='completed',
                summary=json.dumps({
                    "summary": "Great discussion",
                    "sentiment": "positive",
                    "sentiment_score": 0.85
                })
            )
            meeting2 = Meeting(
                owner_user=user,
                title="Neutral Meeting",
                link="https://zoom.us/j/456",
                start_time=datetime.now(timezone.utc) - timedelta(days=10),
                end_time=datetime.now(timezone.utc) - timedelta(days=10, hours=-1),
                state='completed',
                summary=json.dumps({
                    "summary": "Standard meeting",
                    "sentiment": "neutral",
                    "sentiment_score": 0.5
                })
            )
            db.session.add_all([meeting1, meeting2])
            db.session.commit()
            
            response = client.get('/api/mood_trend?days=30&limit=10')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'items' in data
            assert len(data['items']) == 2
            
            # Check first item has sentiment data
            item = data['items'][0]
            assert 'meetingId' in item
            assert 'sentiment' in item
            assert 'sentimentScore' in item
            assert 'startTime' in item

    def test_mood_trend_with_text_summary(self, authenticated_user, app):
        """Test mood trend with plain text summary."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            meeting = Meeting(
                owner_user=user,
                title="Text Summary Meeting",
                link="https://zoom.us/j/789",
                start_time=datetime.now(timezone.utc) - timedelta(days=2),
                end_time=datetime.now(timezone.utc) - timedelta(days=2, hours=-1),
                state='completed',
                summary="This is a plain text summary"
            )
            db.session.add(meeting)
            db.session.commit()
            
            response = client.get('/api/mood_trend')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert len(data['items']) == 1
            # Should have default neutral sentiment
            assert data['items'][0]['sentiment'] == 'neutral'
            assert data['items'][0]['sentimentScore'] == 0.5

    def test_mood_trend_filters_old_meetings(self, authenticated_user, app):
        """Test mood trend filters meetings outside date range."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            old_meeting = Meeting(
                owner_user=user,
                title="Old Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc) - timedelta(days=100),
                end_time=datetime.now(timezone.utc) - timedelta(days=100, hours=-1),
                state='completed'
            )
            recent_meeting = Meeting(
                owner_user=user,
                title="Recent Meeting",
                link="https://zoom.us/j/222",
                start_time=datetime.now(timezone.utc) - timedelta(days=5),
                end_time=datetime.now(timezone.utc) - timedelta(days=5, hours=-1),
                state='completed'
            )
            db.session.add_all([old_meeting, recent_meeting])
            db.session.commit()
            
            response = client.get('/api/mood_trend?days=30')
            
            assert response.status_code == 200
            data = response.get_json()
            assert len(data['items']) == 1
            assert data['items'][0]['title'] == 'Recent Meeting'

    def test_mood_trend_invalid_params(self, authenticated_user, app):
        """Test mood trend with invalid parameters."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/mood_trend?days=invalid')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_mood_trend_respects_limit(self, authenticated_user, app):
        """Test mood trend respects limit parameter."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create 5 meetings
            for i in range(5):
                meeting = Meeting(
                    owner_user=user,
                    title=f"Meeting {i}",
                    link=f"https://zoom.us/j/{i}",
                    start_time=datetime.now(timezone.utc) - timedelta(days=i+1),
                    end_time=datetime.now(timezone.utc) - timedelta(days=i+1, hours=-1),
                    state='completed'
                )
                db.session.add(meeting)
            db.session.commit()
            
            response = client.get('/api/mood_trend?limit=3')
            
            assert response.status_code == 200
            data = response.get_json()
            assert len(data['items']) == 3

    def test_list_all_actions_endpoint(self, authenticated_user, app):
        """Test list all actions endpoint."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            action = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Complete task",
                highlight_time=datetime.now(timezone.utc) + timedelta(days=3)
            )
            db.session.add(action)
            db.session.commit()
            
            response = client.get('/api/highlights?type=action_item')
            
            assert response.status_code == 200
            data = response.get_json()
            assert isinstance(data, list)
            assert len(data) == 1
            assert data[0]['description'] == 'Complete task'
            assert 'dueTs' in data[0]
            assert 'status' in data[0]

    def test_list_all_decisions_endpoint(self, authenticated_user, app):
        """Test list all decisions endpoint."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime.now(timezone.utc) - timedelta(days=1),
                end_time=datetime.now(timezone.utc) - timedelta(days=1, hours=-1),
                state='completed'
            )
            db.session.add(meeting)
            db.session.commit()
            
            decision = Highlight(
                meeting=meeting,
                highlight_type="decision",
                description="Approved new feature"
            )
            db.session.add(decision)
            db.session.commit()
            
            response = client.get('/api/highlights?type=decision')
            
            assert response.status_code == 200
            data = response.get_json()
            assert isinstance(data, list)
            assert len(data) == 1
            assert data[0]['description'] == 'Approved new feature'
            assert data[0]['type'] == 'decision'
            assert 'dueTs' in data[0]

    def test_dashboard_with_date_filters(self, authenticated_user, app):
        """Test dashboard with date range filters."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            from app.models.highlight import Highlight
            
            # Create meeting within range
            meeting = Meeting(
                owner_user=user,
                title="In Range Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime.now(timezone.utc) - timedelta(days=5),
                end_time=datetime.now(timezone.utc) - timedelta(days=5, hours=-1),
                state='completed',
                summary="Meeting summary"
            )
            db.session.add(meeting)
            db.session.commit()
            
            # Add highlights
            action = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Test action"
            )
            decision = Highlight(
                meeting=meeting,
                highlight_type="decision",
                description="Test decision"
            )
            db.session.add_all([action, decision])
            db.session.commit()
            
            from_date = (datetime.now(timezone.utc) - timedelta(days=10)).strftime('%Y-%m-%d')
            to_date = datetime.now(timezone.utc).strftime('%Y-%m-%d')
            
            response = client.get(f'/api/dashboard?from={from_date}&to={to_date}')
            
            assert response.status_code == 200
            data = response.get_json()
            assert 'kpis' in data
            assert data['kpis']['totalMeetings'] == 1
            assert 'recentHighlights' in data

    def test_add_meeting_deleted_user(self, authenticated_user, app):
        """Test add meeting when user is deleted."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Delete the user
            db.session.delete(user)
            db.session.commit()
            
            response = client.post('/api/add_meeting', json={
                'title': 'Test Meeting',
                'description': 'Test',
                'link': 'https://zoom.us/j/123',
                'start_time': '2024-12-10T10:00:00',
                'end_time': '2024-12-10T11:00:00',
                'add_to_calendar': False
            })
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'USER_DELETED'
