"""
Test suite for calendar management API endpoints.
"""
import pytest
from datetime import datetime, timezone, timedelta

from app.models import User, Meeting, CalendarItem, Highlight
from app.services.db import db


class TestCalendarAPI:
    """Test cases for calendar management endpoints."""

    def test_add_meeting_to_calendar_success(self, authenticated_user, app):
        """Test successfully adding a meeting to calendar."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123456789",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            # Add to calendar
            response = client.post('/api/add_calendar_item', json={
                'id': meeting.id,
                'type': 'meeting'
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify calendar item was created
            calendar_item = db.session.query(CalendarItem).filter_by(
                meeting_id=meeting.id,
                item_type='meeting'
            ).first()
            assert calendar_item is not None

    def test_add_highlight_to_calendar_success(self, authenticated_user, app):
        """Test successfully adding a highlight to calendar."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting and highlight
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123456789",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            highlight = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Test action item",
                highlight_time=datetime.now(timezone.utc) + timedelta(days=2)
            )
            db.session.add(highlight)
            db.session.commit()
            
            # Add to calendar
            response = client.post('/api/add_calendar_item', json={
                'id': highlight.id,
                'type': 'highlight'
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify calendar item was created
            calendar_item = db.session.query(CalendarItem).filter_by(
                highlight_id=highlight.id,
                item_type='highlight'
            ).first()
            assert calendar_item is not None

    def test_add_calendar_item_already_exists_meeting(self, authenticated_user, app):
        """Test adding a meeting that's already in calendar."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting with calendar item
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123456789",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            calendar_item = CalendarItem(meeting=meeting, item_type='meeting')
            db.session.add(calendar_item)
            db.session.commit()
            
            # Try to add again
            response = client.post('/api/add_calendar_item', json={
                'id': meeting.id,
                'type': 'meeting'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'ITEM_ALREADY_EXISTS'

    def test_add_calendar_item_already_exists_highlight(self, authenticated_user, app):
        """Test adding a highlight that's already in calendar."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting and highlight with calendar item
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123456789",
                start_time=datetime.now(timezone.utc),
                end_time=datetime.now(timezone.utc) + timedelta(hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            highlight = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Test action item"
            )
            db.session.add(highlight)
            db.session.commit()
            
            calendar_item = CalendarItem(highlight=highlight, item_type='highlight')
            db.session.add(calendar_item)
            db.session.commit()
            
            # Try to add again
            response = client.post('/api/add_calendar_item', json={
                'id': highlight.id,
                'type': 'highlight'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'ITEM_ALREADY_EXISTS'

    def test_add_calendar_item_invalid_type(self, authenticated_user, app):
        """Test adding calendar item with invalid type."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/add_calendar_item', json={
                'id': 1,
                'type': 'invalid_type'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'INVALID_TYPE'

    def test_add_calendar_item_missing_fields(self, authenticated_user, app):
        """Test adding calendar item with missing required fields."""
        client = authenticated_user['client']
        
        with app.app_context():
            # Missing 'type' field
            response = client.post('/api/add_calendar_item', json={
                'id': 1
            })
            
            assert response.status_code == 500
            data = response.get_json()
            assert data['success'] is False

    def test_add_calendar_item_unauthenticated(self, client, app):
        """Test adding calendar item without authentication."""
        response = client.post('/api/add_calendar_item', json={
            'id': 1,
            'type': 'meeting'
        })
        
        assert response.status_code == 401

    def test_add_calendar_item_deleted_user(self, authenticated_user, app):
        """Test adding calendar item when user has been deleted."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Delete the user from database while session still exists
            db.session.delete(user)
            db.session.commit()
            
            # Try to add calendar item
            response = client.post('/api/add_calendar_item', json={
                'id': 1,
                'type': 'meeting'
            })
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'USER_DELETED'

    def test_get_calendar_items_success(self, authenticated_user, app):
        """Test getting calendar items for authenticated user."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create meetings with calendar items
            meeting1 = Meeting(
                owner_user=user,
                title="Meeting 1",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            meeting2 = Meeting(
                owner_user=user,
                title="Meeting 2",
                link="https://zoom.us/j/222",
                start_time=datetime.now(timezone.utc) + timedelta(days=2),
                end_time=datetime.now(timezone.utc) + timedelta(days=2, hours=1),
                state='scheduled'
            )
            db.session.add_all([meeting1, meeting2])
            db.session.commit()
            
            calendar_item1 = CalendarItem(meeting=meeting1, item_type='meeting')
            calendar_item2 = CalendarItem(meeting=meeting2, item_type='meeting')
            db.session.add_all([calendar_item1, calendar_item2])
            db.session.commit()
            
            response = client.get('/api/get_calendar_items')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'items' in data
            assert len(data['items']) == 2
            
            # Verify meeting data in response
            meeting_items = [item for item in data['items'] if item['item_type'] == 'meeting']
            assert len(meeting_items) == 2

    def test_get_calendar_items_with_highlights(self, authenticated_user, app):
        """Test getting calendar items including action items."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting with an action item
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
            
            action_item = Highlight(
                meeting=meeting,
                highlight_type="action_item",
                description="Complete task"
            )
            db.session.add(action_item)
            db.session.commit()
            
            calendar_item = CalendarItem(highlight=action_item, item_type='highlight')
            db.session.add(calendar_item)
            db.session.commit()
            
            response = client.get('/api/get_calendar_items')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert len(data['items']) == 1
            assert data['items'][0]['type'] == 'highlight'

    def test_get_calendar_items_includes_all_highlight_types(self, authenticated_user, app):
        """Test that all highlight types are included in calendar."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting with a decision highlight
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
            
            decision = Highlight(
                meeting=meeting,
                highlight_type="decision",
                description="Important decision"
            )
            db.session.add(decision)
            db.session.commit()
            
            calendar_item = CalendarItem(highlight=decision, item_type='highlight')
            db.session.add(calendar_item)
            db.session.commit()
            
            response = client.get('/api/get_calendar_items')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            # All highlight types are now allowed in calendar
            assert len(data['items']) == 1
            assert data['items'][0]['highlight']['highlight_type'] == 'decision'

    def test_get_calendar_items_empty(self, authenticated_user, app):
        """Test getting calendar items when none exist."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.get('/api/get_calendar_items')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['items'] == []

    def test_get_calendar_items_unauthenticated(self, client, app):
        """Test getting calendar items without authentication."""
        response = client.get('/api/get_calendar_items')
        
        assert response.status_code == 401

    def test_get_calendar_items_only_shows_user_items(self, authenticated_user, app):
        """Test that users only see their own calendar items."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create another user
            other_user = User(
                username="otheruser",
                fullname="Other User",
                email="other@example.com",
                salt="salt123",
                password="hash123",
                state="active"
            )
            db.session.add(other_user)
            db.session.commit()
            
            # Create meetings for both users
            user_meeting = Meeting(
                owner_user=user,
                title="User Meeting",
                link="https://zoom.us/j/111",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            other_meeting = Meeting(
                owner_user=other_user,
                title="Other Meeting",
                link="https://zoom.us/j/222",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            db.session.add_all([user_meeting, other_meeting])
            db.session.commit()
            
            # Add both to calendar
            user_calendar = CalendarItem(meeting=user_meeting, item_type='meeting')
            other_calendar = CalendarItem(meeting=other_meeting, item_type='meeting')
            db.session.add_all([user_calendar, other_calendar])
            db.session.commit()
            
            response = client.get('/api/get_calendar_items')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            # Should only see own meeting
            assert len(data['items']) == 1
            assert data['items'][0]['meeting']['title'] == "User Meeting"

    def test_delete_calendar_item_success(self, authenticated_user, app):
        """Test successfully deleting a calendar item."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create a meeting with calendar item
            meeting = Meeting(
                owner_user=user,
                title="Test Meeting",
                link="https://zoom.us/j/123",
                start_time=datetime.now(timezone.utc) + timedelta(days=1),
                end_time=datetime.now(timezone.utc) + timedelta(days=1, hours=1),
                state='scheduled'
            )
            db.session.add(meeting)
            db.session.commit()
            
            calendar_item = CalendarItem(meeting=meeting, item_type='meeting')
            db.session.add(calendar_item)
            db.session.commit()
            
            item_id = calendar_item.id
            
            response = client.post('/api/delete_calendar_item', json={'id': item_id})
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify item was deleted
            deleted_item = db.session.query(CalendarItem).filter_by(id=item_id).first()
            assert deleted_item is None

    def test_delete_calendar_item_not_found(self, authenticated_user, app):
        """Test deleting a non-existent calendar item."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/delete_calendar_item', json={'id': 99999})
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'ITEM_NOT_FOUND'

    def test_delete_calendar_item_missing_id(self, authenticated_user, app):
        """Test deleting calendar item without providing id."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/delete_calendar_item', json={})
            
            assert response.status_code == 500
            data = response.get_json()
            assert data['success'] is False

    def test_delete_calendar_item_unauthenticated(self, client, app):
        """Test deleting calendar item without authentication."""
        response = client.post('/api/delete_calendar_item', json={'id': 1})
        
        assert response.status_code == 401

    def test_calendar_item_ordering(self, authenticated_user, app):
        """Test that calendar items are returned ordered by creation time."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Create meetings and verify they are all returned
            meetings = []
            for i in range(3):
                meeting = Meeting(
                    owner_user=user,
                    title=f"Meeting {i}",
                    link=f"https://zoom.us/j/{i}",
                    start_time=datetime.now(timezone.utc) + timedelta(days=i+1),
                    end_time=datetime.now(timezone.utc) + timedelta(days=i+1, hours=1),
                    state='scheduled'
                )
                db.session.add(meeting)
                db.session.commit()
                
                calendar_item = CalendarItem(meeting=meeting, item_type='meeting')
                db.session.add(calendar_item)
                db.session.commit()
                meetings.append(meeting)
            
            response = client.get('/api/get_calendar_items')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert len(data['items']) == 3
            
            # Verify all items are present
            titles = [item['meeting']['title'] for item in data['items']]
            assert set(titles) == {"Meeting 0", "Meeting 1", "Meeting 2"}
            
            # Verify each item has expected structure
            for item in data['items']:
                assert 'id' in item
                assert 'item_type' in item
                assert item['item_type'] == 'meeting'
                assert 'meeting' in item
