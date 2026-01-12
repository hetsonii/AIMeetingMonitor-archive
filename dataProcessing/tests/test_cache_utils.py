"""Tests for cache and utility functions."""

import pytest
import os
import json
from unittest.mock import patch, MagicMock, Mock
from utils.cache_utils import (
    ensure_cache_dir,
    cache_path,
    load_cache,
    save_cache,
    write_back,
    download_audio,
    validate_audio_response,
)


def test_ensure_cache_dir(tmp_path, monkeypatch):
    """Test cache directory creation."""
    cache_dir = str(tmp_path / "test_cache")
    monkeypatch.setenv("CACHE_DIR", cache_dir)

    ensure_cache_dir(cache_dir)

    assert os.path.exists(cache_dir)


def test_cache_path():
    """Test cache path generation."""
    result = cache_path("session123", "summary", cache_dir="test_cache")

    assert "session123_summary.json" in result
    assert "test_cache" in result


def test_cache_path_with_slash():
    """Test cache path with session ID containing slashes."""
    result = cache_path("session/123", "summary", cache_dir="test_cache")

    assert "session_123_summary.json" in result


def test_save_and_load_cache(tmp_path):
    """Test saving and loading cache."""
    cache_dir = str(tmp_path / "cache")
    test_data = {"summary": "Test summary", "sentiment": "positive"}

    save_cache("session123", "summary", test_data, cache_dir=cache_dir)
    loaded_data = load_cache("session123", "summary", cache_dir=cache_dir)

    assert loaded_data == test_data


def test_load_cache_miss(tmp_path):
    """Test loading non-existent cache."""
    cache_dir = str(tmp_path / "cache")

    result = load_cache("nonexistent", "summary", cache_dir=cache_dir)

    assert result is None


def test_load_cache_corrupted(tmp_path):
    """Test loading corrupted cache file."""
    cache_dir = str(tmp_path / "cache")
    os.makedirs(cache_dir, exist_ok=True)

    # Create corrupted cache file
    cache_file = os.path.join(cache_dir, "session123_summary.json")
    with open(cache_file, "w") as f:
        f.write("invalid json{")

    result = load_cache("session123", "summary", cache_dir=cache_dir)

    assert result is None


@patch("utils.cache_utils.requests.post")
def test_write_back_success(mock_post, monkeypatch):
    """Test successful write-back to backend."""
    monkeypatch.setenv("SERVICE_TOKEN", "test-token-123")
    mock_post.return_value.status_code = 200

    summary = {
        "summary": "Meeting summary",
        "sentiment": "positive",
        "sentiment_score": 0.9,
        "action_items": [{"description": "Action 1", "assignee": "John"}],
        "decisions": [{"description": "Decision 1"}],
        "references": [{"description": "Doc link"}],
    }

    write_back(
        "session1234",
        summary,
        "Transcription text",
        None
    )
    
    # Should call once with unified endpoint
    assert mock_post.call_count == 1
    call_args = mock_post.call_args
    assert "/api/internal/meeting_analysis" in call_args[0][0]


@patch("utils.cache_utils.requests.post")
def test_write_back_no_token(mock_post):
    """Test write-back skips when no service token."""
    write_back("session123", {}, "text", None)
    
    mock_post.assert_not_called()


@patch("utils.cache_utils.requests.post")
def test_write_back_failure(mock_post, monkeypatch):
    """Test write-back handles failures gracefully."""
    monkeypatch.setenv("SERVICE_TOKEN", "test-token-123")
    mock_post.side_effect = Exception("Network error")

    # Should not raise exception
    write_back(
        "session123",
        {"summary": "test"},
        "text",
        None
    )


def test_validate_audio_response_success():
    """Test successful audio response validation."""
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.headers = {"content-type": "audio/mpeg"}
    mock_response.content = b"fake audio data"

    result = validate_audio_response(mock_response, "test")

    assert result == b"fake audio data"


def test_validate_audio_response_bad_status():
    """Test audio validation with bad status code."""
    mock_response = Mock()
    mock_response.status_code = 404
    mock_response.text = "Not found"

    with pytest.raises(ValueError, match="download failed"):
        validate_audio_response(mock_response, "test")


def test_validate_audio_response_empty():
    """Test audio validation with empty content."""
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.headers = {"content-type": "audio/mpeg"}
    mock_response.content = b""

    with pytest.raises(ValueError, match="empty"):
        validate_audio_response(mock_response, "test")


def test_validate_audio_response_wrong_type():
    """Test audio validation with wrong content type."""
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.headers = {"content-type": "text/html"}
    mock_response.content = b"not audio"

    with pytest.raises(ValueError, match="content-type"):
        validate_audio_response(mock_response, "test")


@patch("utils.cache_utils.requests.get")
def test_download_audio_combined_success(mock_get):
    """Test successful combined audio download."""
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.headers = {"content-type": "audio/mpeg"}
    mock_response.content = b"fake audio data"
    mock_get.return_value = mock_response

    audio_bytes, filename = download_audio("session123", bot_api_url="http://test-bot")

    assert audio_bytes == b"fake audio data"
    assert "session123" in filename


@patch("utils.cache_utils.requests.get")
def test_download_audio_fallback_success(mock_get):
    """Test fallback to individual tracks."""
    mock_combined_fail = Mock()
    mock_combined_fail.status_code = 404
    mock_combined_fail.text = "Not found"

    mock_session_info = Mock()
    mock_session_info.status_code = 200
    mock_session_info.json.return_value = {
        "data": {"users": [{"username": "user1", "files": [{"path": "/audio/user1.mp3"}]}]}
    }

    mock_audio_success = Mock()
    mock_audio_success.status_code = 200
    mock_audio_success.headers = {"content-type": "audio/mpeg"}
    mock_audio_success.content = b"fallback audio"

    mock_get.side_effect = [mock_combined_fail, mock_session_info, mock_audio_success]

    audio_bytes, filename = download_audio("session123", bot_api_url="http://test-bot")

    assert audio_bytes == b"fallback audio"
    assert "user1.mp3" in filename


@patch("utils.cache_utils.requests.get")
def test_download_audio_complete_failure(mock_get):
    """Test complete download failure."""
    mock_get.side_effect = Exception("Network error")

    with pytest.raises(RuntimeError, match="Failed to download audio"):
        download_audio("session123", bot_api_url="http://test-bot")
