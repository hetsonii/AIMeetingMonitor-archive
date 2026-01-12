"""Tests for summarization module."""

import sys
import types
import importlib
import pytest
from unittest.mock import MagicMock, patch


def _import_summarise_with_fakes():

    fake_google = types.ModuleType("google")
    fake_genai = types.ModuleType("google.genai")
    fake_types = types.ModuleType("google.genai.types")
    fake_dotenv = types.ModuleType("dotenv")
    fake_pydantic = types.ModuleType("pydantic")
    fake_tenacity = types.ModuleType("tenacity")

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

    # Fake tenacity decorators - just pass through
    def fake_retry(*args, **kwargs):
        def decorator(func):
            return func

        return decorator

    fake_tenacity.retry = fake_retry
    fake_tenacity.stop_after_attempt = lambda x: None
    fake_tenacity.wait_fixed = lambda x: None
    fake_tenacity.retry_if_exception_type = lambda x: None

    class DummyBaseModel:
        def __init__(self, **kwargs):
            self._data = kwargs

        @classmethod
        def model_validate_json(cls, text):
            import json

            return cls(**json.loads(text))

        @classmethod
        def model_json_schema(cls):
            return {}

        def model_dump_json(self):
            import json

            return json.dumps(self._data)

        def model_dump(self):
            return self._data

    def DummyField(*args, **kwargs):
        return None

    fake_pydantic.BaseModel = DummyBaseModel
    fake_pydantic.Field = DummyField

    sys.modules["google"] = fake_google
    sys.modules["google.genai"] = fake_genai
    sys.modules["google.genai.types"] = fake_types
    sys.modules["dotenv"] = fake_dotenv
    sys.modules["pydantic"] = fake_pydantic
    sys.modules["tenacity"] = fake_tenacity

    # ensure fresh import
    if "modules.summarise" in sys.modules:
        del sys.modules["modules.summarise"]
    return importlib.import_module("modules.summarise")


@pytest.fixture
def summarise_module():
    return _import_summarise_with_fakes()


@pytest.fixture
def mock_genai_client(summarise_module):
    """Mock Google GenAI client."""
    with patch.object(summarise_module, "client") as mock_client:
        yield mock_client


def test_summarize_transcription_success(mock_genai_client, summarise_module):
    """Test successful summarization."""
    # Mock response data
    mock_response_data = {
        "summary": "Meeting summary",
        "sentiment": "positive",
        "sentiment_score": 0.9,
        "action_items": [{"description": "Action 1"}],
        "decisions": [],
        "risks": [],
        "follow_ups": [],
        "key_notes": [],
        "references": [
            {"description": "Product docs", "url": None, "category": "document"}
        ],
    }

    # Setup mock return
    mock_response = MagicMock()
    json_response = summarise_module.AIResponse(
        **mock_response_data
    ).model_dump_json()
    
    # Create a mock chat and message response
    mock_message = MagicMock()
    mock_message.text = json_response
    mock_chat = MagicMock()
    mock_chat.send_message.return_value = mock_message
    mock_genai_client.chats.create.return_value = mock_chat

    result = summarise_module.summarize_transcription("Test transcription")

    assert result["summary"] == "Meeting summary"
    assert result["sentiment"] == "positive"
    assert len(result["action_items"]) == 1
    assert len(result["references"]) == 1
    assert result["references"][0]["description"] == "Product docs"
    mock_genai_client.chats.create.assert_called_once()


def test_summarize_transcription_failure(mock_genai_client, summarise_module):
    """Test summarization failure."""
    mock_genai_client.models.generate_content.side_effect = Exception("API Error")

    with pytest.raises(Exception):
        summarise_module.summarize_transcription("Test transcription")
