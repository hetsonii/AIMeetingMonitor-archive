"""
Test suite for user management API endpoints.
"""
import pytest
from unittest.mock import patch

from app.models import User, SecurityQuestion
from app.services.db import db
from app.helpers.security import hash_password, add_hash_to_secqs


class TestUserAPI:
    """Test cases for user management endpoints."""

    def test_create_user_success(self, client, app, test_user_data):
        """Test successful user creation."""
        with app.app_context():
            response = client.put('/api/create_user', json=test_user_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'id' in data
            assert data['state'] == 'pending'  # Non-test email should be pending
            
            # Verify user was created in database
            user = db.session.query(User).filter_by(email=test_user_data['email']).first()
            assert user is not None
            assert user.username == test_user_data['username']
            assert len(user.security_questions) == 2

    def test_create_user_test_email(self, client, app):
        """Test user creation with test email (should be active immediately)."""
        with app.app_context():
            user_data = {
                'username': 'testuser',
                'fullname': 'Test User',
                'email': 'testuser@test.com',  # Test email
                'password': 'TestPassword123!',
                'secqs': [
                    {"question": "What is your pet's name?", "answer": "fluffy"},
                    {"question": "What is your mother's maiden name?", "answer": "smith"}
                ]
            }
            
            response = client.put('/api/create_user', json=user_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['state'] == 'active'  # Test email should be active

    def test_create_user_duplicate_email(self, client, app, authenticated_user):
        """Test user creation with duplicate email."""
        with app.app_context():
            user_data = {
                'username': 'duplicate',
                'fullname': 'Duplicate User',
                'email': 'test@example.com',  # Same as authenticated user
                'password': 'TestPassword123!',
                'secqs': [
                    {"question": "What is your pet's name?", "answer": "fluffy"}
                ]
            }
            
            response = client.put('/api/create_user', json=user_data)
            
            assert response.status_code == 409
            data = response.get_json()
            assert data['success'] is False
            assert 'EMAIL_EXISTS' in data['error']

    def test_create_user_invalid_email(self, client, app):
        """Test user creation with invalid email."""
        with app.app_context():
            user_data = {
                'username': 'testuser',
                'fullname': 'Test User',
                'email': 'invalid-email',
                'password': 'TestPassword123!',
                'secqs': []
            }
            
            response = client.put('/api/create_user', json=user_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_create_user_weak_password(self, client, app):
        """Test user creation with weak password."""
        with app.app_context():
            user_data = {
                'username': 'testuser',
                'fullname': 'Test User',
                'email': 'test@example.com',
                'password': 'weak',
                'secqs': []
            }
            
            response = client.put('/api/create_user', json=user_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert 'WEAK_PASSWORD' in data['error']

    def test_create_user_test_email_no_secqs(self, client, app):
        """Test user creation with test email but no security questions."""
        with app.app_context():
            user_data = {
                'username': 'testuser',
                'fullname': 'Test User',
                'email': 'test@test.com',  # Test email
                'password': 'TestPassword123!',
                'secqs': []  # No security questions
            }
            
            response = client.put('/api/create_user', json=user_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_user_success(self, authenticated_user, app):
        """Test successful user update."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            update_data = {
                'fullname': 'Updated Full Name',
                'username': 'updateduser',
                'secqs_answers': secqs_answers,
                'secqs': [
                    {"question": "New question 1?", "answer": "new answer 1"},
                    {"question": "New question 2?", "answer": "new answer 2"}
                ]
            }
            
            response = client.post('/api/update_user', json=update_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_update_user_with_password(self, authenticated_user, app):
        """Test user update with password change."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            update_data = {
                'password': 'NewPassword123!',
                'secqs_answers': secqs_answers,
                'secqs': []
            }
            
            response = client.post('/api/update_user', json=update_data)
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_update_user_weak_password(self, authenticated_user, app):
        """Test user update with weak password."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            update_data = {
                'password': 'weak',
                'secqs_answers': secqs_answers,
                'secqs': []
            }
            
            response = client.post('/api/update_user', json=update_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_user_wrong_security_answers(self, authenticated_user, app):
        """Test user update with wrong security answers."""
        client = authenticated_user['client']
        
        with app.app_context():
            update_data = {
                'fullname': 'Updated Name',
                'secqs_answers': [
                    {"question": "What is your favorite color?", "answer": "wrong"},
                    {"question": "What city were you born in?", "answer": "wrong"}
                ],
                'secqs': []
            }
            
            response = client.post('/api/update_user', json=update_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_update_user_unauthenticated(self, client):
        """Test user update without authentication."""
        response = client.post('/api/update_user', json={
            'fullname': 'Updated Name',
            'secqs_answers': [],
            'secqs': []
        })
        
        assert response.status_code == 401

    def test_delete_user_success(self, authenticated_user, app):
        """Test successful user deletion."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            response = client.delete('/api/delete_user', json={
                'secqs_answers': secqs_answers
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_delete_user_wrong_security_answers(self, authenticated_user, app):
        """Test user deletion with wrong security answers."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.delete('/api/delete_user', json={
                'secqs_answers': [
                    {"question": "What is your favorite color?", "answer": "wrong"},
                    {"question": "What city were you born in?", "answer": "wrong"}
                ]
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_delete_user_unauthenticated(self, client):
        """Test user deletion without authentication."""
        response = client.delete('/api/delete_user', json={
            'secqs_answers': []
        })
        
        assert response.status_code == 401

    def test_check_security_answers_correct(self, authenticated_user, app):
        """Test security answers validation with correct answers."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            response = client.post('/api/check_security_answers', json={
                'secqs_answers': secqs_answers
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_check_security_answers_wrong(self, authenticated_user, app):
        """Test security answers validation with wrong answers."""
        client = authenticated_user['client']
        
        with app.app_context():
            response = client.post('/api/check_security_answers', json={
                'secqs_answers': [
                    {"question": "What is your favorite color?", "answer": "wrong"},
                    {"question": "What city were you born in?", "answer": "wrong"}
                ]
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_check_security_answers_unauthenticated(self, client):
        """Test security answers validation without authentication."""
        response = client.post('/api/check_security_answers', json={
            'secqs_answers': []
        })
        
        assert response.status_code == 401

    def test_get_user_info_success(self, authenticated_user, app):
        """Test getting user information."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            response = client.get('/api/user_info')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert data['id'] == user.id
            assert data['username'] == user.username
            assert data['fullname'] == user.fullname
            assert data['email'] == user.email
            assert data['state'] == user.state
            assert len(data['security_questions']) == 2

    def test_get_user_info_unauthenticated(self, client):
        """Test getting user information without authentication."""
        response = client.get('/api/user_info')
        
        assert response.status_code == 401

    def test_update_user_duplicate_email(self, authenticated_user, app):
        """Test user update with duplicate email."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            # Create another user first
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
            
            # Try to update current user to use other user's email
            update_data = {
                'email': 'other@example.com',  # Duplicate email
                'secqs_answers': secqs_answers,
                'secqs': []
            }
            
            response = client.post('/api/update_user', json=update_data)
            
            assert response.status_code == 409
            data = response.get_json()
            assert data['success'] is False

    def test_update_user_invalid_email(self, authenticated_user, app):
        """Test user update with invalid email format."""
        client = authenticated_user['client']
        secqs_answers = authenticated_user['security_questions']
        
        with app.app_context():
            update_data = {
                'email': 'invalid-email-format',
                'secqs_answers': secqs_answers,
                'secqs': []
            }
            
            response = client.post('/api/update_user', json=update_data)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False