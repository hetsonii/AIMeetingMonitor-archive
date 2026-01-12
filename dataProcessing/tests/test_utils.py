"""Tests for utility modules."""

import pytest
import time
from utils.logger import get_logger, setup_logging
from utils.metrics import get_metrics_collector, track_time
from utils.audio_utils import check_ffmpeg_available, reduce_noise, AudioProcessingError
from unittest.mock import patch, MagicMock


def test_logger_setup():
    """Test logger configuration."""
    setup_logging(level="DEBUG", json_format=True)
    logger = get_logger("test_logger")
    assert logger.getEffectiveLevel() == 10  # DEBUG


def test_metrics_collector():
    """Test metrics collection."""
    collector = get_metrics_collector()
    collector.reset()

    collector.record_duration("test_metric", 100.0)
    stats = collector.get_stats("test_metric")

    assert stats["count"] == 1
    assert stats["min_ms"] == 100.0
    assert stats["max_ms"] == 100.0


def test_track_time_decorator():
    """Test track_time decorator."""
    collector = get_metrics_collector()
    collector.reset()

    @track_time("test_func")
    def sample_func():
        time.sleep(0.01)
        return True

    result = sample_func()

    assert result is True
    stats = collector.get_stats("test_func")
    assert stats["count"] == 1
    assert stats["avg_ms"] > 0


def test_check_ffmpeg_available():
    """Test ffmpeg check."""
    # This depends on system state, but we can check it returns bool
    result = check_ffmpeg_available()
    assert isinstance(result, bool)


@patch("subprocess.run")
def test_reduce_noise_success(mock_run):
    """Test successful noise reduction."""
    mock_run.return_value.returncode = 0

    with patch("os.path.exists", return_value=True), patch(
        "utils.audio_utils.check_ffmpeg_available", return_value=True
    ):

        result = reduce_noise("input.mp3", output_path="output.mp3")
        assert result == "output.mp3"
        mock_run.assert_called_once()


@patch("subprocess.run")
def test_reduce_noise_failure(mock_run):
    """Test noise reduction failure."""
    mock_run.return_value.returncode = 1
    mock_run.return_value.stderr = b"Error"

    with patch("os.path.exists", return_value=True), patch(
        "utils.audio_utils.check_ffmpeg_available", return_value=True
    ):

        with pytest.raises(AudioProcessingError):
            reduce_noise("input.mp3")


def test_reduce_noise_no_ffmpeg():
    """Test noise reduction when ffmpeg is missing."""
    with patch("utils.audio_utils.check_ffmpeg_available", return_value=False):
        result = reduce_noise("input.mp3")
        assert result == "input.mp3"
