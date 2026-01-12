"""
Pytest configuration and fixtures for data processing tests
"""

import os
import pytest
from unittest.mock import Mock, patch


@pytest.fixture(autouse=True)
def mock_env_variables(monkeypatch):
    """Mock environment variables for all tests"""
    monkeypatch.setenv("GEMINI_API_KEY", "test-api-key-12345")
    monkeypatch.setenv("CACHE_DIR", "test_cache")
    monkeypatch.setenv("LOG_LEVEL", "DEBUG")


@pytest.fixture
def mock_gemini_client():
    """Mock Gemini API client to avoid real API calls during tests"""
    with patch("google.generativeai.configure") as mock_configure, patch(
        "google.generativeai.GenerativeModel"
    ) as mock_model:

        # Mock the model instance
        mock_instance = Mock()
        mock_model.return_value = mock_instance

        # Mock generate_content response
        mock_response = Mock()
        mock_response.text = "This is a mocked summary of the transcription."
        mock_instance.generate_content.return_value = mock_response

        yield {
            "configure": mock_configure,
            "model": mock_model,
            "instance": mock_instance,
            "response": mock_response,
        }


@pytest.fixture
def sample_audio_file(tmp_path):
    """Create a temporary sample audio file for testing"""
    audio_file = tmp_path / "test_audio.mp3"
    # Create a minimal valid MP3 file header
    audio_file.write_bytes(b"\xff\xfb\x90\x00" + b"\x00" * 100)
    return str(audio_file)


@pytest.fixture
def sample_transcription():
    """Sample transcription text for testing"""
    return """
    User 1: Hello everyone, let's start the meeting.
    User 2: Sure, I'd like to discuss the project timeline.
    User 1: The project is scheduled to complete by end of Q4.
    User 2: That sounds good. What about the budget?
    User 1: We're currently 20% under budget.
    """


@pytest.fixture
def cleanup_cache(tmp_path):
    """Cleanup cache directory after tests"""
    cache_dir = tmp_path / "cache"
    cache_dir.mkdir(exist_ok=True)
    yield cache_dir
    # Cleanup is automatic with tmp_path
