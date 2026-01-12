"""Tests for FastAPI endpoints."""

import sys
import types
import importlib
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock


def _shim_external_modules():
    fake_google = types.ModuleType("google")
    fake_genai = types.ModuleType("google.genai")
    fake_types = types.ModuleType("google.genai.types")
    fake_dotenv = types.ModuleType("dotenv")

    class DummyClient:
        def __init__(self, *args, **kwargs):
            pass

    class DummyConfig:
        def __init__(self, *args, **kwargs):
            pass

    fake_genai.Client = DummyClient
    fake_types.GenerateContentConfig = DummyConfig
    fake_genai.types = fake_types
    fake_dotenv.load_dotenv = lambda *args, **kwargs: None

    sys.modules["google"] = fake_google
    sys.modules["google.genai"] = fake_genai
    sys.modules["google.genai.types"] = fake_types
    sys.modules["dotenv"] = fake_dotenv


_shim_external_modules()
from main import app

client = TestClient(app)


@pytest.fixture
def mock_dependencies():
    """Mock all external dependencies for API tests."""
    with patch("main._download_audio") as mock_download, patch(
        "main.get_transcription"
    ) as mock_transcribe, patch(
        "main.summarize_transcription"
    ) as mock_summarize, patch(
        "main._save_cache"
    ) as mock_save, patch(
        "main._load_cache"
    ) as mock_load, patch(
        "main._write_back"
    ) as mock_write, patch(
        "os.remove"
    ) as mock_remove:

        # Setup defaults
        mock_download.return_value = (b"fake_audio", "temp.mp3")
        mock_transcribe.return_value = "Transcribed text"
        mock_summarize.return_value = {"summary": "Test summary"}
        mock_load.return_value = None

        yield {
            "download": mock_download,
            "transcribe": mock_transcribe,
            "summarize": mock_summarize,
            "save": mock_save,
            "load": mock_load,
            "write": mock_write,
            "remove": mock_remove,
        }


def test_read_root():
    """Test health check endpoint."""
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
