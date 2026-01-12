"""Additional tests to increase coverage."""

import pytest
from unittest.mock import MagicMock, patch, Mock
from modules.transcription import get_transcription


def test_get_transcription_with_multiple_segments():
    """Test transcription with multiple segments."""
    with patch("modules.transcription.model") as mock_model:
        # Setup mock response with multiple segments
        mock_segment1 = MagicMock()
        mock_segment1.start = 0.0
        mock_segment1.text = "First segment"
        
        mock_segment2 = MagicMock()
        mock_segment2.start = 5.5
        mock_segment2.text = "Second segment"
        
        mock_segment3 = MagicMock()
        mock_segment3.start = 12.3
        mock_segment3.text = "Third segment"
        
        mock_model.transcribe.return_value = ([mock_segment1, mock_segment2, mock_segment3], None)

        result = get_transcription("test.mp3")

        assert isinstance(result, list)
        assert len(result) == 3
        assert result[0]["text"] == "First segment"
        assert result[0]["ts"] == 0.0
        assert result[1]["text"] == "Second segment"
        assert result[1]["ts"] == 5.5
        assert result[2]["text"] == "Third segment"
        assert result[2]["ts"] == 12.3


def test_get_transcription_exception():
    """Test transcription raises exception on failure."""
    with patch("modules.transcription.model") as mock_model:
        mock_model.transcribe.side_effect = Exception("Transcription failed")

        with pytest.raises(Exception, match="Transcription failed"):
            get_transcription("test.mp3")


@patch("utils.cache_utils.requests.get")
def test_download_audio_get_user_tracks_failure(mock_get):
    """Test download audio when getting user tracks fails."""
    from utils.cache_utils import download_audio
    
    mock_combined_fail = Mock()
    mock_combined_fail.status_code = 404
    mock_combined_fail.text = "Not found"

    mock_session_fail = Mock()
    mock_session_fail.status_code = 500
    mock_session_fail.text = "Server error"

    mock_get.side_effect = [mock_combined_fail, mock_session_fail]

    with pytest.raises(RuntimeError, match="Failed to download audio"):
        download_audio("session123", bot_api_url="http://test-bot")


@patch("utils.cache_utils.requests.get")
def test_download_audio_no_users_in_session(mock_get):
    """Test download audio when session has no users."""
    from utils.cache_utils import download_audio
    
    mock_combined_fail = Mock()
    mock_combined_fail.status_code = 404
    mock_combined_fail.text = "Not found"

    mock_session_info = Mock()
    mock_session_info.status_code = 200
    mock_session_info.json.return_value = {"data": {"users": []}}

    mock_get.side_effect = [mock_combined_fail, mock_session_info]

    with pytest.raises(RuntimeError, match="Failed to download audio"):
        download_audio("session123", bot_api_url="http://test-bot")


@patch("utils.cache_utils.requests.get")
def test_download_audio_user_track_validation_fails(mock_get):
    """Test download audio when user track download fails validation."""
    from utils.cache_utils import download_audio
    
    mock_combined_fail = Mock()
    mock_combined_fail.status_code = 404
    mock_combined_fail.text = "Not found"

    mock_session_info = Mock()
    mock_session_info.status_code = 200
    mock_session_info.json.return_value = {
        "data": {"users": [{"username": "user1", "files": [{"path": "/audio/user1.mp3"}]}]}
    }

    mock_audio_fail = Mock()
    mock_audio_fail.status_code = 200
    mock_audio_fail.headers = {"content-type": "text/html"}  # Wrong type
    mock_audio_fail.content = b"not audio"

    mock_get.side_effect = [mock_combined_fail, mock_session_info, mock_audio_fail]

    with pytest.raises(RuntimeError, match="Failed to download audio"):
        download_audio("session123", bot_api_url="http://test-bot")


@patch("utils.cache_utils.requests.post")
def test_write_back_with_action_items(mock_post, monkeypatch):
    """Test write-back with action items."""
    from utils.cache_utils import write_back
    
    monkeypatch.setenv("SERVICE_TOKEN", "test-token-123")
    monkeypatch.setenv("BACKEND_API_URL", "http://test-backend")
    mock_post.return_value.status_code = 200

    summary = {
        "summary": "Meeting summary",
        "sentiment": "positive",
        "sentiment_score": 0.9,
        "action_items": [
            {"description": "Task 1", "assignee": "John", "priority": "high"},
            {"description": "Task 2", "assignee": "Jane", "priority": "medium"}
        ],
        "decisions": [{"description": "Decision 1"}],
        "references": [{"description": "Doc link"}],
    }

    write_back("session123", summary, "Transcription text", None)
    
    assert mock_post.call_count == 1
    call_args = mock_post.call_args
    payload = call_args[1]["json"]
    assert "highlights" in payload
    # Should have 2 action items + 1 decision + 1 reference = 4 highlights
    assert len(payload["highlights"]) == 4
    assert payload["summary"] == "Meeting summary"


def test_metrics_record_duration():
    """Test metrics collector record_duration."""
    from utils.metrics import MetricsCollector
    
    collector = MetricsCollector()
    collector.record_duration("test_metric", 123.45, {"context": "test"})
    
    stats = collector.get_stats("test_metric")
    assert stats["count"] == 1
    assert stats["avg_ms"] == 123.45
    assert stats["min_ms"] == 123.45
    assert stats["max_ms"] == 123.45


def test_metrics_increment_counter():
    """Test metrics collector increment_counter."""
    from utils.metrics import MetricsCollector
    
    collector = MetricsCollector()
    collector.increment_counter("test_counter", 5)
    collector.increment_counter("test_counter", 3)
    
    count = collector.get_counter("test_counter")
    assert count == 8


def test_metrics_get_stats_empty():
    """Test metrics collector get_stats for non-existent metric."""
    from utils.metrics import MetricsCollector
    
    collector = MetricsCollector()
    stats = collector.get_stats("nonexistent")
    
    assert stats["count"] == 0
    assert stats["min_ms"] is None
    assert stats["max_ms"] is None
    assert stats["avg_ms"] is None


def test_cache_utils_default_bot_api_url():
    """Test download_audio uses default BOT_API_URL from environment."""
    from utils.cache_utils import download_audio
    import os
    
    with patch("utils.cache_utils.requests.get") as mock_get, \
         patch.dict(os.environ, {"BOT_API_URL": "http://env-bot-url"}):
        
        mock_response = Mock()
        mock_response.status_code = 200
        mock_response.headers = {"content-type": "audio/mpeg"}
        mock_response.content = b"fake audio"
        mock_get.return_value = mock_response

        audio_bytes, filename = download_audio("session123")
        
        # Check that it used the environment variable
        call_url = mock_get.call_args[0][0]
        assert "env-bot-url" in call_url


@patch("utils.cache_utils.requests.get")
def test_get_user_tracks_with_filepath(mock_get):
    """Test _get_user_tracks extracts filePath field."""
    from utils.cache_utils import _get_user_tracks
    
    mock_session_info = Mock()
    mock_session_info.status_code = 200
    mock_session_info.json.return_value = {
        "data": {
            "users": [
                {
                    "username": "user1",
                    "files": [],
                    "filePath": "/audio/recorded.mp3"
                }
            ]
        }
    }
    
    mock_get.return_value = mock_session_info
    
    tracks = _get_user_tracks("http://test-bot", "session123")
    
    assert len(tracks) == 1
    assert tracks[0]["path"] == "/audio/recorded.mp3"
    assert tracks[0]["name"] == "user1"


@patch("utils.cache_utils.requests.get")
def test_get_user_tracks_with_mixed_file_types(mock_get):
    """Test _get_user_tracks handles both dict and string file paths."""
    from utils.cache_utils import _get_user_tracks
    
    mock_session_info = Mock()
    mock_session_info.status_code = 200
    mock_session_info.json.return_value = {
        "data": {
            "users": [
                {
                    "username": "user1",
                    "files": [
                        {"path": "/audio/track1.mp3"},
                        "/audio/track2.mp3"  # String instead of dict
                    ]
                }
            ]
        }
    }
    
    mock_get.return_value = mock_session_info
    
    tracks = _get_user_tracks("http://test-bot", "session123")
    
    assert len(tracks) == 2
    assert tracks[0]["path"] == "/audio/track1.mp3"
    assert tracks[1]["path"] == "/audio/track2.mp3"


@patch("utils.cache_utils.requests.post")
def test_write_back_error_endpoint(mock_post, monkeypatch):
    """Test write_back_error function."""
    from utils.cache_utils import write_back_error
    
    monkeypatch.setenv("SERVICE_TOKEN", "test-token-123")
    monkeypatch.setenv("BACKEND_API_URL", "http://test-backend")
    mock_post.return_value.status_code = 200

    write_back_error("session123", "Test error message")
    
    assert mock_post.call_count == 1
    call_args = mock_post.call_args
    payload = call_args[1]["json"]
    assert payload["recording_session_id"] == "session123"
    assert payload["error_message"] == "Test error message"


def test_metrics_reset():
    """Test metrics collector reset."""
    from utils.metrics import MetricsCollector
    
    collector = MetricsCollector()
    collector.record_duration("metric1", 100.0)
    collector.increment_counter("counter1", 5)
    
    collector.reset()
    
    stats = collector.get_stats("metric1")
    assert stats["count"] == 0
    assert collector.get_counter("counter1") == 0


@patch("utils.cache_utils.requests.get")
def test_try_combined_download_success(mock_get):
    """Test _try_combined_download helper function."""
    from utils.cache_utils import _try_combined_download
    
    mock_response = Mock()
    mock_response.status_code = 200
    mock_response.headers = {"content-type": "audio/mpeg"}
    mock_response.content = b"combined audio data"
    mock_get.return_value = mock_response

    result = _try_combined_download("http://test-bot", "session123")
    
    assert result is not None
    audio_bytes, filename = result
    assert audio_bytes == b"combined audio data"
    assert "session123" in filename


@patch("utils.cache_utils.requests.get")
def test_try_combined_download_failure(mock_get):
    """Test _try_combined_download returns None on failure."""
    from utils.cache_utils import _try_combined_download
    
    mock_response = Mock()
    mock_response.status_code = 404
    mock_response.text = "Not found"
    mock_get.return_value = mock_response

    result = _try_combined_download("http://test-bot", "session123")
    
    assert result is None
