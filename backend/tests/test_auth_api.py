"""
Test suite for authentication API endpoints.
"""
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import patch, MagicMock
import hashlib

from app.models import User, SecurityQuestion
from app.services.db import db
from app.helpers.security import hash_password, get_unique_token, add_hash_to_secqs


class TestAuthenticationAPI:
    """Test cases for authentication endpoints."""

    def test_login_user_success(self, client, app):
        """Test successful user login."""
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
            db.session.add(user)
            db.session.commit()
            
            response = client.post('/api/login_user', json={
                'email': 'test@example.com',
                'password': 'TestPassword123!'
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'id' in data
            assert data['state'] == 'active'

    def test_login_user_invalid_credentials(self, client, app):
        """Test login with invalid credentials."""
        with app.app_context():
            response = client.post('/api/login_user', json={
                'email': 'nonexistent@example.com',
                'password': 'WrongPassword'
            })
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False
            assert 'INVALID_CREDENTIALS' in data['error']

    def test_login_user_wrong_password(self, client, app):
        """Test login with wrong password."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User", 
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            db.session.add(user)
            db.session.commit()
            
            response = client.post('/api/login_user', json={
                'email': 'test@example.com',
                'password': 'WrongPassword'
            })
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False

    def test_login_user_invalid_input(self, client):
        """Test login with invalid input format."""
        response = client.post('/api/login_user', json={
            'email': 'invalid-email',
            # Missing password
        })
        
        assert response.status_code == 500

    def test_logout_user(self, authenticated_user):
        """Test user logout."""
        client = authenticated_user['client']
        
        response = client.post('/api/logout_user')
        
        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

    def test_verify_user_success(self, client, app):
        """Test successful user verification."""
        with app.app_context():
            # Create user with verification token
            unique_token = get_unique_token("test@example.com")
            hashed_token = hashlib.sha256(unique_token).hexdigest()
            
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com", 
                salt=salt,
                password=pwd_hash,
                state="pending",
                verification_token=hashed_token,
                verification_token_expiry=datetime.now(timezone.utc) + timedelta(hours=24)
            )
            db.session.add(user)
            db.session.commit()
            
            response = client.get(f'/api/verify_user/{unique_token.hex()}')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify user state was updated
            db.session.refresh(user)
            assert user.state == 'active'
            assert user.verification_token is None

    def test_verify_user_invalid_token(self, client):
        """Test verification with invalid token."""
        response = client.get('/api/verify_user/invalidtoken')
        
        assert response.status_code == 400
        data = response.get_json()
        assert data['success'] is False

    def test_verify_user_expired_token(self, client, app):
        """Test verification with expired token."""
        with app.app_context():
            unique_token = get_unique_token("test@example.com")
            hashed_token = hashlib.sha256(unique_token).hexdigest()
            
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="pending",
                verification_token=hashed_token,
                verification_token_expiry=datetime.now(timezone.utc) - timedelta(hours=1)  # Expired
            )
            db.session.add(user)
            db.session.commit()
            
            response = client.get(f'/api/verify_user/{unique_token.hex()}')
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False

    def test_generate_reset_success(self, client, app):
        """Test password reset generation."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            db.session.add(user)
            db.session.commit()
            
            response = client.post('/api/generate_reset', json={
                'email': 'test@example.com'
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify reset token was created
            db.session.refresh(user)
            assert user.reset_token is not None

    def test_generate_reset_with_security_questions(self, client, app):
        """Test password reset with security questions for test emails."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@test.com",  # Test email requiring security questions
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            
            # Add security questions
            secqs = [{"question": "What is your favorite color?", "answer": "blue"}]
            add_hash_to_secqs(secqs)
            user.security_questions.append(
                SecurityQuestion(
                    question=secqs[0]["question"],
                    salt=secqs[0]["salt"],
                    answer_hash=secqs[0]["answer_hash"]
                )
            )
            
            db.session.add(user)
            db.session.commit()
            
            response = client.post('/api/generate_reset', json={
                'email': 'test@test.com',
                'secqs': [{"question": "What is your favorite color?", "answer": "blue"}]
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            assert 'token' in data  # Direct token for test emails

    def test_generate_reset_nonexistent_user(self, client):
        """Test password reset for nonexistent user."""
        response = client.post('/api/generate_reset', json={
            'email': 'nonexistent@example.com'
        })
        
        assert response.status_code == 401
        data = response.get_json()
        assert data['success'] is False

    def test_reset_password_success(self, client, app):
        """Test successful password reset."""
        with app.app_context():
            # Create user with reset token
            unique_token = get_unique_token("test@example.com")
            hashed_token = hashlib.sha256(unique_token).hexdigest()
            
            salt, pwd_hash = hash_password("OldPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active",
                reset_token=hashed_token,
                reset_token_expiry=datetime.now(timezone.utc) + timedelta(hours=24)
            )
            db.session.add(user)
            db.session.commit()
            
            response = client.post(f'/api/reset_password/{unique_token.hex()}', json={
                'password': 'NewPassword123!'
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True
            
            # Verify password was updated
            db.session.refresh(user)
            assert user.reset_token is None

    def test_reset_password_weak_password(self, client, app):
        """Test password reset with weak password."""
        with app.app_context():
            unique_token = get_unique_token("test@example.com")
            hashed_token = hashlib.sha256(unique_token).hexdigest()
            
            salt, pwd_hash = hash_password("OldPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active",
                reset_token=hashed_token,
                reset_token_expiry=datetime.now(timezone.utc) + timedelta(hours=24)
            )
            db.session.add(user)
            db.session.commit()
            
            response = client.post(f'/api/reset_password/{unique_token.hex()}', json={
                'password': 'weak'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_get_security_questions(self, authenticated_user):
        """Test getting security questions for authenticated user."""
        client = authenticated_user['client']
        
        response = client.get('/api/get_security_questions')
        
        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True
        assert 'secqs' in data
        assert len(data['secqs']) == 2

    def test_get_security_questions_unauthenticated(self, client):
        """Test getting security questions without authentication."""
        response = client.get('/api/get_security_questions')
        
        assert response.status_code == 401

    def test_resend_verification_email(self, client, app):
        """Test resending verification email."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User", 
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="pending",
                last_mail_sent=datetime.now(timezone.utc) - timedelta(hours=2)  # Old enough
            )
            db.session.add(user)
            db.session.commit()
            
            # Login user first
            client.post('/api/login_user', json={
                'email': 'test@example.com',
                'password': 'TestPassword123!'
            })
            
            response = client.get('/api/resend_verification_email')
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_check_password_valid(self, client):
        """Test password validation endpoint with valid password."""
        response = client.post('/api/check_password', json={
            'password': 'ValidPassword123!'
        })
        
        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is True

    def test_check_password_weak(self, client):
        """Test password validation endpoint with weak password."""
        response = client.post('/api/check_password', json={
            'password': 'weak'
        })
        
        assert response.status_code == 200
        data = response.get_json()
        assert data['success'] is False

    def test_verify_user_invalid_token_format(self, client, app):
        """Test verify user with invalid token format."""
        with app.app_context():
            response = client.get('/api/verify_user/invalid')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_verify_user_nonhex_token(self, client, app):
        """Test verify user with non-hex token."""
        with app.app_context():
            # 64 characters but not valid hex
            response = client.get('/api/verify_user/' + 'x' * 64)
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False

    def test_resend_verification_email_not_pending(self, authenticated_user, app):
        """Test resend verification for already active user."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # User is already active
            response = client.get('/api/resend_verification_email')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'ALREADY_ACTIVE'

    def test_resend_verification_email_no_last_sent(self, client, app):
        """Test resend verification with no previous email sent."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="pending",
                last_mail_sent=None  # No email sent yet
            )
            db.session.add(user)
            db.session.commit()
            
            # Login
            client.post('/api/login_user', json={
                'email': 'test@example.com',
                'password': 'TestPassword123!'
            })
            
            response = client.get('/api/resend_verification_email')
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'INVALID_INPUT'

    def test_resend_verification_email_deleted_user(self, authenticated_user, app):
        """Test resend verification when user is deleted."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Delete the user
            db.session.delete(user)
            db.session.commit()
            
            response = client.get('/api/resend_verification_email')
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'USER_DELETED'

    def test_get_security_questions_deleted_user(self, authenticated_user, app):
        """Test get security questions when user is deleted."""
        client = authenticated_user['client']
        user = authenticated_user['user']
        
        with app.app_context():
            # Delete the user
            db.session.delete(user)
            db.session.commit()
            
            response = client.get('/api/get_security_questions')
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'USER_DELETED'

    def test_generate_reset_nonexistent_email(self, client, app):
        """Test generate reset with non-existent email."""
        with app.app_context():
            response = client.post('/api/generate_reset', json={
                'email': 'nonexistent@example.com'
            })
            
            assert response.status_code == 401
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'UNAUTHORIZED'

    def test_generate_reset_test_email_without_secqs(self, client, app):
        """Test generate reset for @test.com without security questions."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="user@test.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            
            secqs = [
                {"question": "Question 1?", "answer": "answer1"}
            ]
            add_hash_to_secqs(secqs)
            for item in secqs:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Without security questions
            response = client.post('/api/generate_reset', json={
                'email': 'user@test.com'
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'INVALID_SECURITY_QUESTIONS'

    def test_generate_reset_test_email_wrong_answers(self, client, app):
        """Test generate reset for @test.com with wrong security answers."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="user@test.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            
            secqs = [
                {"question": "Question 1?", "answer": "answer1"}
            ]
            add_hash_to_secqs(secqs)
            for item in secqs:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # With wrong answers
            response = client.post('/api/generate_reset', json={
                'email': 'user@test.com',
                'secqs': [{"question": "Question 1?", "answer": "wronganswer"}]
            })
            
            assert response.status_code == 400
            data = response.get_json()
            assert data['success'] is False
            assert data['error'] == 'INVALID_SECURITY_QUESTIONS'

    def test_reset_password_api_endpoint(self, client, app):
        """Test reset password API endpoint."""
        with app.app_context():
            salt, pwd_hash = hash_password("OldPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            
            # Generate reset token
            unique_token = get_unique_token(user.email)
            user.reset_token = hashlib.sha256(unique_token).hexdigest()
            user.reset_token_expiry = datetime.now(timezone.utc) + timedelta(hours=24)
            
            db.session.add(user)
            db.session.commit()
            
            response = client.post(f'/api/reset_password/{unique_token.hex()}', json={
                'password': 'NewPassword123!'
            })
            
            assert response.status_code == 200
            data = response.get_json()
            assert data['success'] is True

    def test_reset_password_landing_get(self, client, app):
        """Test reset password landing page GET request."""
        with app.app_context():
            response = client.get('/reset-password/abc123')
            
            assert response.status_code in [200, 400, 401]
            assert b'password' in response.data.lower() or b'reset' in response.data.lower()

    def test_reset_password_landing_post_mismatch(self, client, app):
        """Test reset password landing POST with mismatched passwords."""
        with app.app_context():
            salt, pwd_hash = hash_password("OldPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            
            unique_token = get_unique_token(user.email)
            user.reset_token = hashlib.sha256(unique_token).hexdigest()
            user.reset_token_expiry = datetime.now(timezone.utc) + timedelta(hours=24)
            
            db.session.add(user)
            db.session.commit()
            
            response = client.post(f'/reset-password/{unique_token.hex()}', data={
                'password': 'NewPassword123!',
                'confirm': 'DifferentPassword123!'
            })
            
            assert response.status_code == 200
            assert b'do not match' in response.data.lower()

    def test_reset_password_landing_post_success(self, client, app):
        """Test reset password landing POST with success."""
        with app.app_context():
            salt, pwd_hash = hash_password("OldPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="active"
            )
            
            unique_token = get_unique_token(user.email)
            user.reset_token = hashlib.sha256(unique_token).hexdigest()
            user.reset_token_expiry = datetime.now(timezone.utc) + timedelta(hours=24)
            
            db.session.add(user)
            db.session.commit()
            
            response = client.post(f'/reset-password/{unique_token.hex()}', data={
                'password': 'NewPassword123!',
                'confirm': 'NewPassword123!'
            })
            
            assert response.status_code == 200
            assert b'updated' in response.data.lower() or b'success' in response.data.lower()

    def test_verify_user_landing_success(self, client, app):
        """Test verify user landing page with valid token."""
        with app.app_context():
            salt, pwd_hash = hash_password("TestPassword123!")
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt=salt,
                password=pwd_hash,
                state="pending"
            )
            
            unique_token = get_unique_token(user.email)
            user.verification_token = hashlib.sha256(unique_token).hexdigest()
            user.verification_token_expiry = datetime.now(timezone.utc) + timedelta(hours=24)
            
            db.session.add(user)
            db.session.commit()
            
            response = client.get(f'/verify/{unique_token.hex()}')
            
            assert response.status_code == 200
            assert b'success' in response.data.lower() or b'verified' in response.data.lower()

    def test_verify_user_landing_failure(self, client, app):
        """Test verify user landing page with invalid token."""
        with app.app_context():
            response = client.get('/verify/' + 'a' * 64)
            
            assert response.status_code in [400, 401]
            assert b'invalid' in response.data.lower() or b'expired' in response.data.lower()