"""
Test suite for security helper functions.
"""
import pytest
import hashlib
import secrets
from datetime import datetime, timezone

from app.helpers.security import (
    aes256cbc_encrypt,
    aes256cbc_decrypt,
    get_unique_token,
    hash_with_salt,
    add_hash_to_secqs,
    compare_secqs,
    hash_password
)
from app.models import User, SecurityQuestion
from app.services.db import db


class TestAESEncryption:
    """Test cases for AES-256-CBC encryption/decryption."""

    def test_encrypt_decrypt_round_trip(self):
        """Test that encryption and decryption work correctly."""
        # Generate a 32-byte key
        key = secrets.token_bytes(32)
        original_data = b"This is a secret message!"
        
        # Encrypt
        encrypted = aes256cbc_encrypt(original_data, key)
        
        # Decrypt
        decrypted = aes256cbc_decrypt(encrypted, key)
        
        assert decrypted == original_data

    def test_encrypt_different_outputs_with_padding(self):
        """Test that encryption produces different output than input."""
        key = secrets.token_bytes(32)
        data = b"Short message"
        
        encrypted = aes256cbc_encrypt(data, key)
        
        # Encrypted data should be different and likely longer due to padding
        assert encrypted != data

    def test_encrypt_invalid_key_length(self):
        """Test that encryption fails with incorrect key length."""
        short_key = b"tooshort"
        data = b"Test data"
        
        with pytest.raises(ValueError, match="Key must be 32 bytes"):
            aes256cbc_encrypt(data, short_key)

    def test_encrypt_empty_data(self):
        """Test encrypting empty data."""
        key = secrets.token_bytes(32)
        data = b""
        
        encrypted = aes256cbc_encrypt(data, key)
        decrypted = aes256cbc_decrypt(encrypted, key)
        
        assert decrypted == data

    def test_encrypt_large_data(self):
        """Test encrypting larger data blocks."""
        key = secrets.token_bytes(32)
        data = b"A" * 10000  # 10KB of data
        
        encrypted = aes256cbc_encrypt(data, key)
        decrypted = aes256cbc_decrypt(encrypted, key)
        
        assert decrypted == data

    def test_decrypt_with_wrong_key(self):
        """Test that decryption with wrong key fails."""
        key1 = secrets.token_bytes(32)
        key2 = secrets.token_bytes(32)
        data = b"Secret message"
        
        encrypted = aes256cbc_encrypt(data, key1)
        
        # Decrypting with wrong key should raise an error or produce garbage
        with pytest.raises(Exception):
            aes256cbc_decrypt(encrypted, key2)

    def test_encrypt_unicode_data(self):
        """Test encrypting Unicode text."""
        key = secrets.token_bytes(32)
        text = "Hello 世界 🌍"
        data = text.encode('utf-8')
        
        encrypted = aes256cbc_encrypt(data, key)
        decrypted = aes256cbc_decrypt(encrypted, key)
        
        assert decrypted.decode('utf-8') == text


class TestUniqueToken:
    """Test cases for unique token generation."""

    def test_get_unique_token_returns_bytes(self):
        """Test that unique token returns bytes."""
        token = get_unique_token("test@example.com")
        
        assert isinstance(token, bytes)
        assert len(token) == 32  # SHA256 produces 32 bytes

    def test_get_unique_token_different_emails_different_tokens(self):
        """Test that different emails produce different tokens."""
        token1 = get_unique_token("user1@example.com")
        token2 = get_unique_token("user2@example.com")
        
        assert token1 != token2

    def test_get_unique_token_same_email_different_tokens(self):
        """Test that same email produces different tokens (due to timestamp/salt)."""
        token1 = get_unique_token("test@example.com")
        token2 = get_unique_token("test@example.com")
        
        # Should be different because timestamp and salt are different
        assert token1 != token2

    def test_get_unique_token_empty_email(self):
        """Test unique token with empty email."""
        token = get_unique_token("")
        
        assert isinstance(token, bytes)
        assert len(token) == 32


class TestHashWithSalt:
    """Test cases for hash_with_salt function."""

    def test_hash_with_salt_consistent(self):
        """Test that same input produces same hash."""
        salt = secrets.token_bytes(32)
        value = "password123"
        
        hash1 = hash_with_salt(salt, value)
        hash2 = hash_with_salt(salt, value)
        
        assert hash1 == hash2

    def test_hash_with_salt_different_salts(self):
        """Test that different salts produce different hashes."""
        salt1 = secrets.token_bytes(32)
        salt2 = secrets.token_bytes(32)
        value = "password123"
        
        hash1 = hash_with_salt(salt1, value)
        hash2 = hash_with_salt(salt2, value)
        
        assert hash1 != hash2

    def test_hash_with_salt_different_values(self):
        """Test that different values produce different hashes."""
        salt = secrets.token_bytes(32)
        
        hash1 = hash_with_salt(salt, "password1")
        hash2 = hash_with_salt(salt, "password2")
        
        assert hash1 != hash2

    def test_hash_with_salt_returns_hex_string(self):
        """Test that hash returns hex string."""
        salt = secrets.token_bytes(32)
        value = "test"
        
        result = hash_with_salt(salt, value)
        
        assert isinstance(result, str)
        # Should be 64 characters (32 bytes * 2 for hex)
        assert len(result) == 64
        # Should be valid hex
        int(result, 16)

    def test_hash_with_salt_empty_value(self):
        """Test hashing empty value."""
        salt = secrets.token_bytes(32)
        value = ""
        
        hash1 = hash_with_salt(salt, value)
        hash2 = hash_with_salt(salt, value)
        
        assert hash1 == hash2
        assert len(hash1) == 64


class TestAddHashToSecqs:
    """Test cases for add_hash_to_secqs function."""

    def test_add_hash_to_secqs_adds_fields(self):
        """Test that function adds salt and hash fields."""
        secqs = [
            {"question": "What is your favorite color?", "answer": "blue"},
            {"question": "Where were you born?", "answer": "Tokyo"}
        ]
        
        add_hash_to_secqs(secqs)
        
        for item in secqs:
            assert "salt" in item
            assert "answer_hash" in item
            assert isinstance(item["salt"], str)
            assert isinstance(item["answer_hash"], str)
            assert len(item["salt"]) == 64  # 32 bytes as hex
            assert len(item["answer_hash"]) == 64  # 32 bytes as hex

    def test_add_hash_to_secqs_strips_whitespace(self):
        """Test that function strips whitespace from questions and answers."""
        secqs = [
            {"question": "  What is your name?  ", "answer": "  John  "}
        ]
        
        add_hash_to_secqs(secqs)
        
        assert secqs[0]["question"] == "What is your name?"
        assert secqs[0]["answer"] == "John"

    def test_add_hash_to_secqs_different_answers_different_hashes(self):
        """Test that different answers produce different hashes."""
        secqs = [
            {"question": "Question 1", "answer": "answer1"},
            {"question": "Question 2", "answer": "answer2"}
        ]
        
        add_hash_to_secqs(secqs)
        
        assert secqs[0]["answer_hash"] != secqs[1]["answer_hash"]

    def test_add_hash_to_secqs_empty_list(self):
        """Test with empty list."""
        secqs = []
        
        add_hash_to_secqs(secqs)
        
        assert secqs == []

    def test_add_hash_to_secqs_modifies_in_place(self):
        """Test that function modifies list in place."""
        secqs = [
            {"question": "Test?", "answer": "answer"}
        ]
        
        original_list = secqs
        add_hash_to_secqs(secqs)
        
        assert secqs is original_list
        assert "salt" in secqs[0]


class TestCompareSecqs:
    """Test cases for compare_secqs function."""

    def test_compare_secqs_correct_answers(self, app):
        """Test that correct answers return True."""
        with app.app_context():
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt="salt",
                password="hash",
                state="active"
            )
            
            # Create security questions
            secqs_original = [
                {"question": "What is your favorite color?", "answer": "blue"},
                {"question": "Where were you born?", "answer": "Tokyo"}
            ]
            add_hash_to_secqs(secqs_original)
            
            for item in secqs_original:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Test with correct answers
            secqs_test = [
                {"question": "What is your favorite color?", "answer": "blue"},
                {"question": "Where were you born?", "answer": "Tokyo"}
            ]
            
            result = compare_secqs(user, secqs_test)
            
            assert result is True

    def test_compare_secqs_wrong_answer(self, app):
        """Test that wrong answers return False."""
        with app.app_context():
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt="salt",
                password="hash",
                state="active"
            )
            
            secqs_original = [
                {"question": "What is your favorite color?", "answer": "blue"}
            ]
            add_hash_to_secqs(secqs_original)
            
            for item in secqs_original:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Test with wrong answer
            secqs_test = [
                {"question": "What is your favorite color?", "answer": "red"}
            ]
            
            result = compare_secqs(user, secqs_test)
            
            assert result is False

    def test_compare_secqs_missing_question(self, app):
        """Test that missing question returns False."""
        with app.app_context():
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt="salt",
                password="hash",
                state="active"
            )
            
            secqs_original = [
                {"question": "Question 1", "answer": "answer1"},
                {"question": "Question 2", "answer": "answer2"}
            ]
            add_hash_to_secqs(secqs_original)
            
            for item in secqs_original:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Test with only one question (missing the second)
            secqs_test = [
                {"question": "Question 1", "answer": "answer1"}
            ]
            
            result = compare_secqs(user, secqs_test)
            
            assert result is False

    def test_compare_secqs_strips_whitespace(self, app):
        """Test that whitespace is stripped during comparison."""
        with app.app_context():
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt="salt",
                password="hash",
                state="active"
            )
            
            secqs_original = [
                {"question": "Question?", "answer": "answer"}
            ]
            add_hash_to_secqs(secqs_original)
            
            for item in secqs_original:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Test with whitespace in question and answer
            secqs_test = [
                {"question": "  Question?  ", "answer": "  answer  "}
            ]
            
            result = compare_secqs(user, secqs_test)
            
            assert result is True

    def test_compare_secqs_exception_handling(self, app):
        """Test that exceptions return False."""
        with app.app_context():
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt="salt",
                password="hash",
                state="active"
            )
            
            # Add security question with invalid salt (not proper hex)
            sq = SecurityQuestion(
                question="Test question",
                salt="invalid_hex_string",  # This will cause error when converting to bytes
                answer_hash="somehash"
            )
            user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Test with data that will trigger exception during processing
            secqs_test = [
                {"question": "Test question", "answer": "answer"}
            ]
            
            result = compare_secqs(user, secqs_test)
            
            assert result is False

    def test_compare_secqs_case_sensitive(self, app):
        """Test that comparison is case-sensitive."""
        with app.app_context():
            user = User(
                username="testuser",
                fullname="Test User",
                email="test@example.com",
                salt="salt",
                password="hash",
                state="active"
            )
            
            secqs_original = [
                {"question": "Question?", "answer": "Answer"}
            ]
            add_hash_to_secqs(secqs_original)
            
            for item in secqs_original:
                sq = SecurityQuestion(
                    question=item["question"],
                    salt=item["salt"],
                    answer_hash=item["answer_hash"]
                )
                user.security_questions.append(sq)
            
            db.session.add(user)
            db.session.commit()
            
            # Test with different case
            secqs_test = [
                {"question": "Question?", "answer": "answer"}
            ]
            
            result = compare_secqs(user, secqs_test)
            
            assert result is False


class TestHashPassword:
    """Test cases for hash_password function."""

    def test_hash_password_returns_tuple(self):
        """Test that hash_password returns salt and hash."""
        result = hash_password("TestPassword123!")
        
        assert isinstance(result, tuple)
        assert len(result) == 2
        salt, pwd_hash = result
        assert isinstance(salt, str)
        assert isinstance(pwd_hash, str)

    def test_hash_password_salt_length(self):
        """Test that salt is correct length."""
        salt, pwd_hash = hash_password("password")
        
        # Salt should be 32 bytes as hex = 64 characters
        assert len(salt) == 64
        # Hash should also be 64 characters
        assert len(pwd_hash) == 64

    def test_hash_password_different_passwords(self):
        """Test that different passwords produce different hashes."""
        salt1, hash1 = hash_password("password1")
        salt2, hash2 = hash_password("password2")
        
        assert hash1 != hash2
        assert salt1 != salt2

    def test_hash_password_same_password_different_salts(self):
        """Test that same password produces different salts and hashes."""
        salt1, hash1 = hash_password("password")
        salt2, hash2 = hash_password("password")
        
        # Different salts
        assert salt1 != salt2
        # Different hashes due to different salts
        assert hash1 != hash2

    def test_hash_password_can_verify(self):
        """Test that password can be verified using the salt."""
        password = "MySecurePassword123!"
        salt, pwd_hash = hash_password(password)
        
        # Verify by re-hashing with same salt
        salt_bytes = bytes.fromhex(salt)
        verify_hash = hash_with_salt(salt_bytes, password)
        
        assert verify_hash == pwd_hash

    def test_hash_password_wrong_password_fails(self):
        """Test that wrong password doesn't match hash."""
        password = "CorrectPassword"
        wrong_password = "WrongPassword"
        salt, pwd_hash = hash_password(password)
        
        # Try to verify with wrong password
        salt_bytes = bytes.fromhex(salt)
        verify_hash = hash_with_salt(salt_bytes, wrong_password)
        
        assert verify_hash != pwd_hash

    def test_hash_password_empty_password(self):
        """Test hashing empty password."""
        salt, pwd_hash = hash_password("")
        
        assert len(salt) == 64
        assert len(pwd_hash) == 64

    def test_hash_password_unicode_password(self):
        """Test hashing Unicode password."""
        password = "パスワード123🔒"
        salt, pwd_hash = hash_password(password)
        
        assert len(salt) == 64
        assert len(pwd_hash) == 64
        
        # Verify it works
        salt_bytes = bytes.fromhex(salt)
        verify_hash = hash_with_salt(salt_bytes, password)
        assert verify_hash == pwd_hash

    def test_hash_password_long_password(self):
        """Test hashing very long password."""
        password = "A" * 1000
        salt, pwd_hash = hash_password(password)
        
        assert len(salt) == 64
        assert len(pwd_hash) == 64
