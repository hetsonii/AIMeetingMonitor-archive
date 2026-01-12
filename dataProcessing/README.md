# AIMeetingMonitor - Data Processing Module

The **dataProcessing** module is the core analytical engine of the AIMeetingMonitor platform. It handles audio transcription, meeting summarization, and provides actionable insights using advanced AI models.

## 🚀 Features

### Core Capabilities

- **Audio Transcription**: High-accuracy speech-to-text using [Faster Whisper](https://github.com/SYSTRAN/faster-whisper) with `base.en` model and int8 quantization for optimal performance.
- **Noise Reduction**: FFmpeg-based audio preprocessing with high-pass/low-pass filters and FFT denoising (`afftdn`) to enhance transcription quality.
- **AI Summarization**: Structured meeting summaries using Google Gemini 2.5 Flash with automatic retry logic (3 attempts, 60s intervals).
- **Intelligent Caching**: File-based caching system for transcripts and summaries to reduce API costs and latency.

### Structured Output

- **Summary**: Concise meeting overview (80-120 words, 3 sentences)
- **Action Items**: Tasks with assignees, deadlines (ISO-8601), and priorities
- **Decisions**: Key outcomes with context, stakeholders, and impact analysis
- **Risks**: Identified concerns with severity levels and mitigation strategies
- **Follow-ups**: Next steps with owners and context
- **Key Notes**: Important highlights categorized by topic
- **References**: Mentioned resources (documents, websites, books) with URLs
- **Sentiment Analysis**: Overall meeting tone with confidence scores (0.0-1.0)

### Production-Ready Features

- **Structured Logging**: JSON-formatted logs with request ID tracking, context variables, and configurable levels (DEBUG/INFO/WARNING/ERROR)
- **Performance Metrics**: Thread-safe metrics collection tracking execution times, API calls, and resource usage
- **Health Checks**: Built-in health check endpoints for container orchestration
- **Error Handling**: Comprehensive error handling with automatic retries and graceful degradation
- **Docker Support**: Multi-stage Dockerfile with separate test and production targets

## 🛠️ Architecture

The module is built as a **FastAPI** microservice that interacts with:

- **Bot Service**: To retrieve audio recordings (combined or individual tracks).
- **Backend Service**: To push processed results (summaries, transcripts, segments).
- **Google Gemini API**: For generative AI tasks with structured JSON output.

### Directory Structure

```
dataProcessing/
├── main.py                      # FastAPI application and endpoints
├── modules/                     # Core processing logic
│   ├── __init__.py
│   ├── transcription.py         # Whisper-based transcription with noise reduction
│   └── summarise.py             # Gemini AI summarization with Pydantic schemas
├── utils/                       # Shared utilities
│   ├── __init__.py
│   ├── logger.py                # Structured logging (JSON/development formatters)
│   ├── metrics.py               # Performance tracking and metrics collection
│   ├── audio_utils.py           # FFmpeg audio preprocessing and noise reduction
│   └── cache_utils.py           # Caching and audio download utilities
├── tests/                       # Test suite
│   ├── conftest.py              # Pytest fixtures and configuration
│   ├── test_api.py              # API endpoint integration tests
│   ├── test_transcription.py   # Transcription module tests
│   ├── test_summarization.py   # Summarization module tests
│   ├── test_cache_utils.py     # Cache utilities tests
│   └── test_utils.py            # General utilities tests
├── requirements.txt             # Python dependencies
├── Dockerfile                   # Multi-stage Docker build
├── docker-compose.yml           # Docker Compose configuration
├── .env.example                 # Environment variables template
├── API_DOCUMENTATION.md         # Detailed API reference
└── ARCHITECTURE.md              # System architecture documentation
```

## ⚡ Setup & Installation

### Prerequisites

- Python 3.9+
- FFmpeg (required for audio processing)
- Google Gemini API Key

### Installation

1. **Clone the repository** (if not already done).

2. **Create a virtual environment**:

   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install dependencies**:

   ```bash
   pip install -r requirements.txt
   ```

4. **Install FFmpeg**:
   - **macOS**: `brew install ffmpeg`
   - **Ubuntu**: `sudo apt install ffmpeg`

### Docker Deployment

The easiest way to run the dataProcessing service is using Docker.

#### Prerequisites

- Docker and Docker Compose installed
- Google Gemini API Key

#### Quick Start with Docker Compose

1. **Copy the environment template**:

   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` and add your configuration**:

   ```env
   GEMINI_API_KEY=your-actual-api-key
   SERVICE_TOKEN=your-service-token
   BOT_API_URL=http://localhost:3000
   BACKEND_API_URL=http://127.0.0.1:5111
   ```

3. **Start the service**:

   ```bash
   docker-compose up -d
   ```

4. **View logs**:

   ```bash
   docker-compose logs -f
   ```

5. **Stop the service**:

   ```bash
   docker-compose down
   ```

#### Manual Docker Build

If you prefer to build and run manually:

```bash
# Build the image
docker build -t aimeetingmonitor-dataprocessing .

# Run the container
docker run -d \
  --name dataprocessing \
  -p 8000:8000 \
  -e GEMINI_API_KEY=your-api-key \
  -e SERVICE_TOKEN=your-token \
  -v $(pwd)/cache:/app/cache \
  aimeetingmonitor-dataprocessing
```

#### Health Check

Once running, verify the service is healthy:

```bash
curl http://localhost:8000/
# Expected: {"status":"ok"}
```

## ⚙️ Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Service Configuration
BOT_API_URL=http://localhost:3000          # Bot service URL for audio downloads
BACKEND_API_URL=http://127.0.0.1:5111     # Backend service URL for write-back
SERVICE_TOKEN=your-service-token           # Authentication token for service-to-service calls
CACHE_DIR=cache                            # Directory for caching transcripts and summaries

# AI Configuration
GEMINI_API_KEY=your-gemini-api-key         # Google Gemini API key (required)

# Logging Configuration
LOG_LEVEL=INFO                             # Logging level: DEBUG, INFO, WARNING, ERROR, CRITICAL
LOG_FORMAT=false                           # true for JSON logs (production), false for human-readable (development)
```

### Environment Variables Reference

| Variable          | Required | Default                 | Description                                          |
| ----------------- | -------- | ----------------------- | ---------------------------------------------------- |
| `BOT_API_URL`     | Yes      | `http://localhost:3000` | Bot service endpoint for audio retrieval             |
| `BACKEND_API_URL` | Yes      | `http://127.0.0.1:5111` | Backend service endpoint for data persistence        |
| `SERVICE_TOKEN`   | Yes      | -                       | Authentication token for inter-service communication |
| `GEMINI_API_KEY`  | Yes      | -                       | Google Gemini API key for AI summarization           |
| `CACHE_DIR`       | No       | `cache`                 | Directory path for local file caching                |
| `LOG_LEVEL`       | No       | `INFO`                  | Logging verbosity level                              |
| `LOG_FORMAT`      | No       | `false`                 | Enable JSON logging for production environments      |

## 🏃 Usage

### Running the Service

```bash
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`.

### OR Using Docker

```bash
docker compose up --build -d
```

### Key Endpoints

#### Health Check

- **GET** `/`: Returns `{"status": "ok"}` if service is running.

#### Generate Meeting Summary

- **GET** `/generate-summary/{session_id}`
- **Query Parameters**:
  - `force` (optional, default: `false`): Bypass cache and regenerate summary
- **Returns**: Structured summary with action items, decisions, risks, sentiment, etc.
- **Caching**: Results are cached; use `force=true` to invalidate

#### Get Transcript Segments

- **GET** `/api/meetings/{session_id}/transcript`
- **Query Parameters**:
  - `force` (optional, default: `false`): Bypass cache and regenerate transcript
- **Returns**: Array of transcript segments with timestamps, speaker info, and text
- **Caching**: Results are cached; use `force=true` to invalidate

See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for detailed API reference including request/response schemas.

## 🧪 Testing

The project uses `pytest` for testing with comprehensive coverage.

### Running Tests

```bash
# Build and run tests
docker compose build dataprocessing-test && docker compose run --it dataprocessing-test
```

```bash
# Run code quality checks
docker compose run --rm dataprocessing-test flake8 modules/ utils/ main.py --max-line-length=125 --statistics
```

### Test Coverage

The test suite includes:

- **API Tests** (`test_api.py`): Health check and endpoint integration tests
- **Transcription Tests** (`test_transcription.py`): Audio processing and Whisper model tests
- **Summarization Tests** (`test_summarization.py`): Gemini AI integration and schema validation
- **Cache Tests** (`test_cache_utils.py`): Caching logic and audio download utilities
- **Utility Tests** (`test_utils.py`): Logger, metrics, and audio utilities

Target coverage: **75%** (enforced in CI/CD)

## 🔍 Observability

### Structured Logging

The module provides comprehensive logging with two output formats:

#### Development Format (Human-Readable)

```bash
LOG_FORMAT=false  # Color-coded, timestamp-prefixed logs
```

Example output:

```
2024-12-05 22:30:15 | INFO     | modules.transcription | Starting transcription for: audio.mp3
2024-12-05 22:30:18 | INFO     | modules.transcription | Transcription completed: 42 segments | duration=2847.32ms
```

#### Production Format (JSON)

```bash
LOG_FORMAT=true  # Structured JSON logs for log aggregation systems
```

Example output:

```json
{
  "timestamp": "2024-12-05T22:30:15Z",
  "level": "INFO",
  "logger": "modules.transcription",
  "message": "Transcription completed: 42 segments",
  "module": "transcription",
  "function": "get_transcription",
  "line": 95,
  "duration_ms": 2847.32,
  "request_id": "req-abc123"
}
```

### Performance Metrics

The module includes a thread-safe metrics collector that tracks:

- **Duration Metrics**: Execution times for key operations
- `transcription.get_transcription`: Audio-to-text conversion time
- `transcription.get_segments`: Segment extraction time
- `summarization.summarize_transcription`: AI summarization time

- **Statistics**: Min, max, average, and recent values for each metric
- **Counters**: Custom event counters for tracking API calls, errors, etc.

#### Using Metrics in Code

```python
from utils.metrics import track_time, Timer, get_metrics_collector

# Decorator for functions
@track_time("custom_operation")
def my_function():
    pass

# Context manager for code blocks
with Timer("audio_download") as timer:
    # ... download logic
    pass
print(f"Download took {timer.duration_ms}ms")

# Access metrics
collector = get_metrics_collector()
stats = collector.get_stats("transcription.get_transcription")
print(f"Average transcription time: {stats['avg_ms']:.2f}ms")
```

### Request Tracking

Logs support request ID tracking for tracing requests across services:

```python
from utils.logger import set_request_id, clear_request_id

set_request_id("req-abc123")  # All subsequent logs include this ID
# ... processing
clear_request_id()  # Clean up after request
```

### Health Monitoring

- **Health Check Endpoint**: `GET /` returns `{"status": "ok"}`
- **Docker Health Check**: Automatic container health monitoring (30s interval)
- **Metrics Endpoint**: Access performance metrics via `get_metrics_collector().get_all_metrics()`

## 🔧 Technology Stack

### Core Framework

- **FastAPI** (≥0.115.0): Modern, high-performance web framework for building APIs
- **Uvicorn** (≥0.30.0): Lightning-fast ASGI server with standard extras

### AI & Machine Learning

- **Google Gemini AI** (≥1.40.0): Generative AI for structured summarization
- **Faster Whisper** (≥1.0.0): Optimized speech-to-text transcription
- **Pydantic** (≥2.9.0): Data validation and schema definition

### Audio Processing

- **FFmpeg**: Audio preprocessing, noise reduction, and format conversion
- **PyAV** (≥13.0.0): Python bindings for FFmpeg libraries

### HTTP & Networking

- **Requests** (≥2.32.0): HTTP library for service-to-service communication
- **HTTPX** (≥0.27.0): Async HTTP client

### Utilities

- **python-dotenv** (≥1.0.0): Environment variable management
- **Tenacity** (≥9.0.0): Retry logic with exponential backoff

### Testing & Quality

- **pytest** (≥8.3.0): Testing framework
- **pytest-cov** (≥5.0.0): Coverage reporting
- **pytest-mock** (≥3.14.0): Mocking utilities
- **pytest-asyncio** (≥0.24.0): Async test support
- **flake8** (≥7.1.0): Code linting

### Deployment

- **Docker**: Multi-stage containerization
- **Docker Compose**: Service orchestration
