# Project Structure

Detailed explanation of the dataProcessing module's file organization, responsibilities, and architecture.

## Directory Tree

```
dataProcessing/
├── main.py                      # FastAPI application entry point
│
├── modules/                     # Core processing modules
│   ├── __init__.py
│   ├── transcription.py         # Whisper-based audio transcription
│   └── summarise.py             # Gemini AI summarization
│
├── utils/                       # Shared utility modules
│   ├── __init__.py
│   ├── logger.py                # Structured logging system
│   ├── metrics.py               # Performance metrics collection
│   ├── audio_utils.py           # FFmpeg audio processing
│   └── cache_utils.py           # Caching and audio download
│
├── tests/                       # Test suite
│   ├── conftest.py              # Pytest fixtures and configuration
│   ├── test_api.py              # API endpoint tests
│   ├── test_transcription.py   # Transcription module tests
│   ├── test_summarization.py   # Summarization module tests
│   ├── test_cache_utils.py     # Cache utilities tests
│   └── test_utils.py            # General utilities tests
│
├── docs/                        # Documentation
│   ├── API_DOCUMENTATION.md     # API reference (Markdown)
│   ├── API_DOCUMENTATION.html   # API reference (Interactive)
│   ├── ARCHITECTURE.md          # System architecture
│   ├── INSTALLATION.md          # Installation guide
│   └── USE_CASES.md             # Practical use cases
│
├── cache/                       # Cache storage (generated)
├── venv/                        # Virtual environment (generated)
├── coverage_sample/             # Test coverage reports (generated)
├── DPyResults/                  # Code quality analysis (generated)
│
├── .env                         # Environment variables (not committed)
├── .env.example                 # Environment template
├── .gitignore                   # Git ignore rules
├── .dockerignore                # Docker ignore rules
├── Dockerfile                   # Multi-stage Docker build
├── docker-compose.yml           # Docker Compose configuration
├── requirements.txt             # Python dependencies
└── README.md                    # Master documentation
```

---

## Application Entry Point

### `main.py`

**Purpose:** FastAPI application setup and API endpoints

**Responsibilities:**

-   Initialize FastAPI application
-   Configure CORS middleware
-   Setup logging
-   Load environment variables
-   Define API routes
-   Handle request/response lifecycle

**Endpoints:**

-   `GET /` → Health check
-   `GET /generate-summary/{session_id}` → Generate AI summary
-   `GET /api/meetings/{session_id}/transcript` → Get transcript segments

**Configuration:**

```python
BOT_API_URL = os.getenv("BOT_API_URL", "http://localhost:3000")
BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://127.0.0.1:5000")
SERVICE_TOKEN = os.getenv("SERVICE_TOKEN")
CACHE_DIR = os.getenv("CACHE_DIR", "cache")
```

**Startup:**

```bash
uvicorn main:app --reload --port 8000
```

---

## Core Modules (`modules/`)

### `modules/transcription.py`

**Purpose:** Audio-to-text conversion using Faster Whisper

**Key Functions:**

#### `get_transcription(audio_file_path: str) -> str`

**Responsibilities:**

-   Load Whisper model (base.en, int8 quantization)
-   Apply noise reduction if FFmpeg available
-   Transcribe audio to text
-   Return complete transcript as string

**Model Configuration:**

-   Model: `base.en`
-   Device: `cpu`
-   Compute Type: `int8`
-   Language: English

**Flow:**

```
Audio File → Noise Reduction → Whisper Model → Transcript Text
```

---

#### `get_segments(audio_file_path: str) -> list[dict]`

**Responsibilities:**

-   Transcribe audio with timestamps
-   Format segments with speaker info
-   Return structured segment list

**Segment Schema:**

```python
{
    "id": "seg-1",
    "ts": 0.0,              # Timestamp in seconds
    "speaker": "Speaker",   # Speaker identifier
    "text": "Hello...",     # Transcribed text
    "meetingId": ""         # Set by caller
}
```

---

#### `_format_segment(segment, index: int) -> dict`

**Purpose:** Convert Whisper segment to API format

**Private Helper:** Internal formatting function

---

#### `_apply_noise_reduction(audio_path: str) -> str`

**Purpose:** Apply FFmpeg noise reduction

**Returns:** Path to processed audio file

**Dependencies:** FFmpeg, audio_utils

---

#### `_cleanup_temp_file(file_path: str)`

**Purpose:** Remove temporary audio files

**Error Handling:** Logs warnings on cleanup failure

---

### `modules/summarise.py`

**Purpose:** AI-powered meeting summarization using Google Gemini

**Key Functions:**

#### `summarize_transcription(transcription: str) -> dict`

**Responsibilities:**

-   Generate structured summary using Gemini 2.5 Flash
-   Extract action items, decisions, risks
-   Perform sentiment analysis
-   Return AIResponse schema

**AI Configuration:**

-   Model: `gemini-2.0-flash-exp`
-   Temperature: 0.7
-   Response Format: JSON
-   Retry Logic: 3 attempts, 60s intervals

**Prompt Engineering:**

-   System instruction with structured output format
-   Detailed schema definitions
-   Example-based guidance
-   Constraint specifications

**Response Schema:**

```python
{
    "summary": str,              # 80-120 words, 3 sentences
    "sentiment": str,            # positive/neutral/negative/mixed
    "sentiment_score": float,    # 0.0-1.0
    "action_items": [...],       # ActionItem objects
    "decisions": [...],          # Decision objects
    "risks": [...],              # Risk objects
    "follow_ups": [...],         # FollowUp objects
    "key_notes": [...],          # KeyNote objects
    "references": [...]          # Reference objects
}
```

---

#### `_log_retry_attempt(retry_state)`

**Purpose:** Log retry attempts for debugging

**Private Helper:** Used by tenacity retry decorator

---

#### `_build_system_instruction() -> str`

**Purpose:** Construct detailed AI prompt

**Returns:** Multi-paragraph system instruction with schema

---

**Data Models (Pydantic):**

-   `ActionItem`: Task with assignee, deadline, priority
-   `Decision`: Decision with context, stakeholders, impact
-   `Risk`: Risk with severity, mitigation
-   `FollowUp`: Follow-up with owner, context
-   `KeyNote`: Note with topic, content
-   `Reference`: Reference with title, URL, type
-   `AIResponse`: Complete response container

---

## Utility Modules (`utils/`)

### `utils/logger.py`

**Purpose:** Structured logging with JSON and development formats

**Key Functions:**

#### `setup_logging(level: str, json_format: bool)`

**Responsibilities:**

-   Configure logging level
-   Set output format (JSON or human-readable)
-   Add context variables support
-   Setup request ID tracking

**Formatters:**

**JSONFormatter:**

-   Structured JSON output for production
-   Includes timestamp, level, logger, message
-   Adds context: module, function, line number
-   Supports extra fields (duration_ms, request_id)

**DevelopmentFormatter:**

-   Human-readable colored output
-   Format: `YYYY-MM-DD HH:MM:SS | LEVEL | logger | message`
-   Color-coded by level

---

#### `get_logger(name: str) -> logging.Logger`

**Purpose:** Get logger instance for module

**Usage:**

```python
logger = get_logger(__name__)
logger.info("Processing started")
```

---

#### `set_request_id(request_id: str)`

**Purpose:** Set request ID for log correlation

**Thread-Safe:** Uses contextvars

---

#### `clear_request_id()`

**Purpose:** Clear request ID after request completes

---

#### `log_with_extra(logger, level, message, **kwargs)`

**Purpose:** Log with additional context fields

**Example:**

```python
log_with_extra(logger, "info", "Processed", duration_ms=123.45)
```

---

### `utils/metrics.py`

**Purpose:** Performance metrics collection and tracking

**Key Components:**

#### `MetricsCollector` (Class)

**Purpose:** Thread-safe metrics collection

**Methods:**

-   `record_duration(name, duration_ms)`: Record execution time
-   `increment_counter(name, value)`: Increment counter
-   `get_stats(name)`: Get duration statistics
-   `get_counter(name)`: Get counter value
-   `get_all_metrics()`: Get all metrics
-   `reset()`: Clear all metrics

**Storage:**

-   `_durations`: Dict of name → list of durations
-   `_counters`: Dict of name → counter value

**Thread Safety:** Uses threading.Lock

---

#### `track_time(metric_name: str)` (Decorator)

**Purpose:** Automatically track function execution time

**Usage:**

```python
@track_time("transcription.get_transcription")
def get_transcription(audio_file):
    # Function automatically timed
    pass
```

**Features:**

-   Records duration in milliseconds
-   Logs execution time
-   Handles exceptions gracefully

---

#### `track_async_time(metric_name: str)` (Decorator)

**Purpose:** Track async function execution time

**Usage:**

```python
@track_async_time("api.generate_summary")
async def generate_summary(session_id):
    # Async function automatically timed
    pass
```

---

#### `Timer` (Context Manager)

**Purpose:** Manual timing of code blocks

**Usage:**

```python
with Timer("audio_download") as timer:
    # Code to time
    pass
print(f"Took {timer.duration_ms}ms")
```

---

#### `get_metrics_collector() -> MetricsCollector`

**Purpose:** Get singleton metrics collector instance

---

### `utils/audio_utils.py`

**Purpose:** FFmpeg-based audio processing

**Key Functions:**

#### `check_ffmpeg_available() -> bool`

**Purpose:** Check if FFmpeg is installed and accessible

**Returns:** True if FFmpeg found in PATH

**Usage:** Called before noise reduction

---

#### `reduce_noise(input_path: str, output_path: str) -> str`

**Purpose:** Apply FFmpeg noise reduction filters

**Responsibilities:**

-   Apply high-pass filter (200 Hz)
-   Apply low-pass filter (3000 Hz)
-   Apply FFT denoising (afftdn)
-   Normalize audio levels

**FFmpeg Command:**

```bash
ffmpeg -i input.mp3 \
  -af "highpass=f=200,lowpass=f=3000,afftdn=nf=-25,loudnorm" \
  output.mp3
```

**Error Handling:**

-   Raises `AudioProcessingError` on failure
-   Logs detailed error messages

---

**Custom Exception:**

-   `AudioProcessingError`: Raised on FFmpeg failures

---

### `utils/cache_utils.py`

**Purpose:** Caching and audio download utilities

**Key Functions:**

#### `ensure_cache_dir(cache_dir: str)`

**Purpose:** Create cache directory if not exists

**Default:** `cache/`

---

#### `cache_path(session_id: str, cache_type: str, cache_dir: str) -> str`

**Purpose:** Generate cache file path

**Cache Types:**

-   `"transcript"` → `{session_id}_transcript.json`
-   `"summary"` → `{session_id}_summary.json`

---

#### `load_cache(session_id: str, cache_type: str, cache_dir: str) -> dict | None`

**Purpose:** Load cached data if exists

**Returns:** Cached data or None

**Error Handling:** Returns None on file not found or JSON decode error

---

#### `save_cache(session_id: str, cache_type: str, data: dict, cache_dir: str)`

**Purpose:** Save data to cache file

**Format:** JSON with indentation

---

#### `write_back(session_id: str, summary: dict, transcription: str, segments: list)`

**Purpose:** Send processed data to Backend API

**Responsibilities:**

-   POST summary to `/api/meetings/{session_id}/summary`
-   POST transcription to `/api/meetings/{session_id}/transcription`
-   POST segments to `/api/meetings/{session_id}/segments`

**Authentication:** Uses SERVICE_TOKEN header

**Error Handling:**

-   Validates responses
-   Logs failures
-   Raises exceptions on critical errors

**Complexity:** High (CC=18) - handles multiple API calls with error handling

---

#### `validate_audio_response(response) -> bytes`

**Purpose:** Validate and extract audio data from response

**Checks:**

-   Status code 200
-   Non-empty content
-   Content-Type is audio

**Returns:** Audio bytes

---

#### `download_audio(session_id: str) -> tuple[bytes, str]`

**Purpose:** Download audio from Bot API

**Strategies:**

1. Try combined recording first
2. Fallback to user tracks if combined fails
3. Raise error if both fail

**Returns:** (audio_bytes, temp_filename)

**Endpoints:**

-   Combined: `GET /api/audio/sessions/{session_id}/download`
-   User tracks: `GET /api/audio/sessions/{session_id}/users/{user_dir}/files/{filename}`

---

#### `_try_combined_download(session_id: str) -> bytes | None`

**Purpose:** Attempt to download combined recording

**Private Helper:** Returns None on failure

---

#### `_get_user_tracks(session_id: str) -> list[dict]`

**Purpose:** Get list of user audio tracks

**Returns:** List of user track metadata

**Complexity:** Medium (CC=9) - parses session data

---

#### `_try_user_track_download(session_id: str, user_track: dict) -> bytes | None`

**Purpose:** Download specific user track

**Private Helper:** Returns None on failure

---

## Tests (`tests/`)

### `tests/conftest.py`

**Purpose:** Pytest fixtures and test configuration

**Fixtures:**

-   `mock_env_variables`: Mock environment variables
-   `mock_gemini_client`: Mock Google Gemini client
-   `sample_audio_file`: Temporary test audio file
-   `sample_transcription`: Sample transcript text
-   `cleanup_cache`: Clean up cache after tests

**Scope:** Function-level (recreated per test)

---

### `tests/test_api.py`

**Purpose:** API endpoint integration tests

**Test Coverage:**

-   Health check endpoint
-   FastAPI application setup
-   CORS configuration
-   Mock dependency injection

**Mocking Strategy:**

-   Patch external dependencies
-   Mock Bot API responses
-   Mock Gemini API calls

---

### `tests/test_transcription.py`

**Purpose:** Transcription module tests

**Test Coverage:**

-   Successful transcription
-   Noise reduction integration
-   Noise reduction failure handling
-   Segment extraction
-   Error scenarios

**Mocks:**

-   Whisper model
-   FFmpeg/noise reduction

---

### `tests/test_summarization.py`

**Purpose:** Summarization module tests

**Test Coverage:**

-   Successful summary generation
-   API failure handling
-   Response schema validation
-   Retry logic

**Mocking Strategy:**

-   Complex import mocking with `unittest.mock`
-   Fake Gemini client responses
-   Schema validation

**Complexity:** High - requires careful mocking of AI SDK

---

### `tests/test_cache_utils.py`

**Purpose:** Cache utilities tests

**Test Coverage:**

-   Cache directory creation
-   Cache path generation
-   Save and load operations
-   Corrupted cache handling
-   Write-back to Backend API
-   Audio download (combined and fallback)
-   Response validation

**Test Count:** 16 tests

---

### `tests/test_utils.py`

**Purpose:** General utilities tests

**Test Coverage:**

-   Logger setup
-   Metrics collection
-   Time tracking decorators
-   FFmpeg availability check
-   Noise reduction

**Test Count:** 7 tests

---

## Documentation (`docs/`)

### `docs/API_DOCUMENTATION.md`

**Format:** Markdown

**Contents:**

-   Endpoint specifications
-   Request/response schemas
-   Data models
-   Error handling
-   Caching behavior

---

### `docs/API_DOCUMENTATION.html`

**Format:** Interactive HTML

**Features:**

-   3-column layout (nav, content, code examples)
-   Syntax highlighting
-   Code examples in cURL, Python, JavaScript
-   Dark theme
-   Smooth scrolling navigation

---

### `docs/ARCHITECTURE.md`

**Contents:**

-   System architecture overview
-   Component interactions
-   Data flow diagrams
-   Technology stack
-   Design decisions

---

### `docs/INSTALLATION.md`

**Contents:**

-   Prerequisites
-   Quick start (Docker)
-   Local development setup
-   Configuration guide
-   Verification steps

---

### `docs/USE_CASES.md`

**Contents:**

-   Basic use cases
-   Advanced scenarios
-   Integration patterns
-   Error handling examples
-   Best practices

---

## Configuration Files

### `.env`

**Purpose:** Environment variables (not committed to Git)

**Required Variables:**

```env
GEMINI_API_KEY=your-api-key
SERVICE_TOKEN=your-token
BOT_API_URL=http://localhost:3000
BACKEND_API_URL=http://localhost:5000
```

**Optional Variables:**

```env
CACHE_DIR=cache
LOG_LEVEL=INFO
LOG_FORMAT=false
```

---

### `.env.example`

**Purpose:** Environment template with documentation

**Committed:** Yes (without secrets)

---

### `requirements.txt`

**Purpose:** Python dependencies

**Categories:**

-   Core API: fastapi, uvicorn
-   AI/ML: google-genai, faster-whisper
-   Audio: av (PyAV)
-   HTTP: requests, httpx
-   Config: python-dotenv, pydantic
-   Utilities: tenacity
-   Testing: pytest, pytest-cov, pytest-mock, pytest-asyncio
-   Quality: flake8

**Total:** 14 packages (31 lines with comments)

---

### `Dockerfile`

**Purpose:** Multi-stage Docker build

**Stages:**

1. **Base**: Common dependencies (Python, FFmpeg, packages)
2. **Test**: Test environment with coverage
3. **Production**: Optimized runtime with non-root user

**Features:**

-   FFmpeg installation
-   Non-root user (appuser, UID 1000)
-   Health check
-   Cache directory creation
-   Multi-stage optimization

---

### `docker-compose.yml`

**Purpose:** Docker Compose service definition

**Services:**

1. **dataprocessing**: Production service
2. **dataprocessing-test**: Test service (profile: test)

**Features:**

-   Environment file loading
-   Volume mounting (cache persistence)
-   Health checks
-   Network configuration
-   Restart policies

---

### `.gitignore`

**Ignored:**

-   `venv/`
-   `__pycache__/`
-   `.env`
-   `cache/`
-   `*.pyc`
-   `.pytest_cache/`
-   `coverage/`

---

### `.dockerignore`

**Ignored:**

-   `venv/`
-   `cache/`
-   `coverage/`
-   `*.pyc`
-   `.git/`
-   Documentation files

---

## Generated Directories

### `cache/`

**Purpose:** File-based caching for transcripts and summaries

**Structure:**

```
cache/
├── {session_id}_transcript.json
└── {session_id}_summary.json
```

**Lifecycle:** Created on first use, persisted across restarts

---

### `venv/`

**Purpose:** Python virtual environment

**Created by:** `python3 -m venv venv`

**Contains:** Isolated Python packages

---

### `coverage_sample/`

**Purpose:** Test coverage reports (HTML)

**Generated by:** `pytest --cov-report=html`

**Contents:**

-   `index.html`: Coverage summary
-   Module-specific coverage pages
-   CSS and JavaScript assets

---

### `DPyResults/`

**Purpose:** Code quality analysis from Designite Python

**Files:**

-   `dataProcessing_arch_smells.csv`: Architecture smells
-   `dataProcessing_design_smells.csv`: Design smells
-   `dataProcessing_implementation_smells.csv`: Implementation smells
-   `dataProcessing_class_module_metrics.csv`: Class/module metrics
-   `dataProcessing_function_metrics.csv`: Function metrics
-   `dpy_log_*.log`: Analysis logs

---

## File Naming Conventions

-   **Modules:** `{name}.py` (lowercase, underscores)
-   **Tests:** `test_{name}.py`
-   **Documentation:** `{NAME}.md` (uppercase)
-   **Configuration:** `.{name}` or `{name}.{ext}`

---

## Import Patterns

### Relative Imports

```python
# Within same package
from .transcription import get_transcription

# Cross-package
from modules.summarise import summarize_transcription
from utils.logger import get_logger
```

### Absolute Imports

```python
# Standard library
import os
import json

# Third-party
from fastapi import FastAPI
import requests

# Local modules
from modules.transcription import get_transcription
```

---

## Dependency Graph

```
main.py (FastAPI App)
    ↓
modules/
    ├── transcription.py
    │       ↓
    │   faster-whisper, audio_utils
    │
    └── summarise.py
            ↓
        google-genai, pydantic
    ↓
utils/
    ├── logger.py → logging, contextvars
    ├── metrics.py → threading, functools
    ├── audio_utils.py → subprocess, FFmpeg
    └── cache_utils.py → requests, json
    ↓
External Services
    ├── Bot API (audio download)
    ├── Backend API (write-back)
    ├── Google Gemini API (summarization)
    └── FFmpeg (audio processing)
```

---

## Data Flow

### Transcription Flow

```
1. API Request → main.py
2. Download Audio → cache_utils.download_audio()
3. Save to Temp File → /tmp/{session_id}.mp3
4. Noise Reduction → audio_utils.reduce_noise()
5. Transcription → transcription.get_segments()
6. Cache Result → cache_utils.save_cache()
7. Return Response → FastAPI
```

### Summarization Flow

```
1. API Request → main.py
2. Check Cache → cache_utils.load_cache()
3. If Miss:
   a. Download Audio
   b. Transcribe → transcription.get_transcription()
   c. Summarize → summarise.summarize_transcription()
   d. Cache Result
   e. Write Back → cache_utils.write_back()
4. Return Response → FastAPI
```

---

## Code Quality Metrics

**Test Coverage:** 75%+ (enforced in CI/CD)

**Code Smells:**

-   Architecture: 1 (acceptable)
-   Design: 13 (mostly false positives)
-   Implementation: 78 (mostly cosmetic)

**Complexity:**

-   Highest CC: 18 (`write_back` function)
-   Average CC: 2-3 (most functions)

**Lines of Code:**

-   Total: ~1,500 lines (excluding tests)
-   Tests: ~1,200 lines
-   Documentation: ~2,000 lines

---

## Best Practices

### Logging

```python
logger = get_logger(__name__)
logger.info(f"Processing session: {session_id}")
logger.error(f"Failed to process: {error}", exc_info=True)
```

### Metrics

```python
@track_time("operation_name")
def my_function():
    pass
```

### Error Handling

```python
try:
    result = risky_operation()
except Exception as e:
    logger.error(f"Operation failed: {e}", exc_info=True)
    raise
```

### Caching

```python
cached = load_cache(session_id, "summary")
if cached:
    return cached
# ... process and save
save_cache(session_id, "summary", result)
```

---

## Development Workflow

1. **Setup**: `python3 -m venv venv && source venv/bin/activate`
2. **Install**: `pip install -r requirements.txt`
3. **Configure**: `cp .env.example .env` (edit with credentials)
4. **Run**: `uvicorn main:app --reload`
5. **Test**: `pytest tests/ -v --cov=modules --cov=utils`
6. **Lint**: `flake8 modules/ utils/ main.py`

---

## Production Deployment

1. **Build**: `docker-compose build dataprocessing`
2. **Configure**: Edit `.env` with production values
3. **Deploy**: `docker-compose up -d dataprocessing`
4. **Monitor**: `docker-compose logs -f dataprocessing`
5. **Health**: `curl http://localhost:8000/`

---

## Summary

The dataProcessing module is a well-structured FastAPI microservice with:

-   ✅ Clear separation of concerns (modules, utils, tests)
-   ✅ Comprehensive documentation
-   ✅ High test coverage (75%+)
-   ✅ Production-ready features (logging, metrics, caching)
-   ✅ Docker support with multi-stage builds
-   ✅ Extensive error handling and retry logic
-   ✅ AI-powered capabilities (transcription, summarization)
