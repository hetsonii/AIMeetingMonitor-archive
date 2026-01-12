"""Tests for transcription module."""

import pytest
from unittest.mock import MagicMock, patch
from modules.transcription import get_transcription


@pytest.fixture
def mock_whisper_model():
    """Mock Faster Whisper model."""
    with patch("modules.transcription.model") as mock_model:
        yield mock_model


@pytest.fixture
def mock_reduce_noise():
    """Mock reduce_noise function."""
    with patch("modules.transcription.reduce_noise") as mock_reduce:
        mock_reduce.side_effect = lambda x: x  # Return input path
        yield mock_reduce


def test_get_transcription_success(mock_whisper_model):
    """Test successful transcription."""
    # Setup mock response
    mock_segment = MagicMock()
    mock_segment.start = 0.0
    mock_segment.text = "Hello world"
    mock_whisper_model.transcribe.return_value = ([mock_segment], None)

    result = get_transcription("test.mp3")

    assert isinstance(result, list)
    assert len(result) == 1
    assert result[0]["text"] == "Hello world"
    assert result[0]["ts"] == 0.0
    mock_whisper_model.transcribe.assert_called_once()


def test_get_transcription_noise_reduction_failure(
    mock_whisper_model, mock_reduce_noise
):
    """Test transcription when noise reduction fails."""
    mock_reduce_noise.side_effect = Exception("Noise reduction error")

    mock_segment = MagicMock()
    mock_segment.start = 0.0
    mock_segment.text = "Hello world"
    mock_whisper_model.transcribe.return_value = ([mock_segment], None)

    result = get_transcription("test.mp3")

    assert isinstance(result, list)
    assert len(result) == 1
    assert result[0]["text"] == "Hello world"
    # Should still proceed with original file
    mock_whisper_model.transcribe.assert_called_with("test.mp3", beam_size=5)



