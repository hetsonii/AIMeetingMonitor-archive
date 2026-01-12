# Installation Guide

This guide provides comprehensive instructions for installing and setting up the **dataProcessing** module of the AIMeetingMonitor platform.

## Table of Contents

-   [Prerequisites](#prerequisites)
-   [Quick Start (Docker)](#quick-start-docker)
-   [Local Development Setup](#local-development-setup)
-   [Configuration](#configuration)
-   [Verification](#verification)
-   [Next Steps](#next-steps)

---

## Prerequisites

### Required Software

| Software           | Minimum Version | Purpose                       | Installation Guide                                          |
| ------------------ | --------------- | ----------------------------- | ----------------------------------------------------------- |
| **Docker**         | 20.10+          | Container runtime             | [Install Docker](https://docs.docker.com/get-docker/)       |
| **Docker Compose** | 2.0+            | Multi-container orchestration | [Install Compose](https://docs.docker.com/compose/install/) |
| **Python**         | 3.9+            | Runtime (local dev only)      | [Install Python](https://www.python.org/downloads/)         |
| **FFmpeg**         | 4.0+            | Audio processing              | See [FFmpeg Installation](#ffmpeg-installation)             |

### Required API Keys

-   **Google Gemini API Key**: Required for AI summarization
    -   Get your key at: [Google AI Studio](https://makersuite.google.com/app/apikey)
    -   Free tier available with rate limits

### System Requirements

-   **RAM**: Minimum 4GB (8GB recommended for optimal performance)
-   **Disk Space**: 2GB for Docker images + cache storage
-   **Network**: Internet connection for API calls and model downloads

---

## Quick Start (Docker)

The fastest way to get started is using Docker. This method handles all dependencies automatically.

### Step 1: Clone the Repository

```bash
git clone https://github.com/yourusername/AIMeetingMonitor.git
cd AIMeetingMonitor/dataProcessing
```

### Step 2: Configure Environment

Copy the example environment file and edit it with your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your preferred text editor:

```bash
nano .env  # or vim, code, etc.
```

**Minimum required configuration:**

```env
# AI Configuration (REQUIRED)
GEMINI_API_KEY=your-actual-gemini-api-key-here

# Service Configuration (REQUIRED)
SERVICE_TOKEN=your-secure-service-token
BOT_API_URL=http://localhost:3000
BACKEND_API_URL=http://localhost:5000
```

> [!IMPORTANT]
> Replace `your-actual-gemini-api-key-here` with your real API key from Google AI Studio.

### Step 3: Start the Service

```bash
docker-compose up -d
```

This command will:

1. Download the Python 3.11 base image
2. Install FFmpeg and system dependencies
3. Install Python packages from `requirements.txt`
4. Build and start the dataProcessing service
5. Expose the API on port 8000

### Step 4: Verify Installation

Check that the service is running:

```bash
# Check container status
docker-compose ps

# View logs
docker-compose logs -f dataprocessing

# Test health endpoint
curl http://localhost:8000/
```

**Expected response:**

```json
{ "status": "ok" }
```

✅ **Success!** Your dataProcessing service is now running at `http://localhost:8000`

---

## Local Development Setup

For development, testing, or environments where Docker is not available, follow these steps.

### Step 1: Install System Dependencies

#### FFmpeg Installation

**macOS:**

```bash
brew install ffmpeg
```

**Ubuntu/Debian:**

```bash
sudo apt update
sudo apt install -y ffmpeg
```

**Windows:**

1. Download from [FFmpeg.org](https://ffmpeg.org/download.html)
2. Extract and add to PATH
3. Verify: `ffmpeg -version`

**Verify installation:**

```bash
ffmpeg -version
# Should show version 4.0 or higher
```

### Step 2: Set Up Python Environment

```bash
# Navigate to dataProcessing directory
cd dataProcessing

# Create virtual environment
python3 -m venv venv

# Activate virtual environment
# On macOS/Linux:
source venv/bin/activate
# On Windows:
# venv\Scripts\activate

# Upgrade pip
pip install --upgrade pip
```

### Step 3: Install Python Dependencies

```bash
pip install -r requirements.txt
```

This installs:

-   FastAPI and Uvicorn (API framework)
-   Google Gemini AI SDK
-   Faster Whisper (transcription)
-   PyAV (audio processing)
-   Testing and quality tools

**Installation time:** ~2-5 minutes depending on your connection

### Step 4: Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Service Configuration
BOT_API_URL=http://localhost:3000
BACKEND_API_URL=http://localhost:5000
SERVICE_TOKEN=your-service-token-here
CACHE_DIR=cache

# AI Configuration
GEMINI_API_KEY=your-gemini-api-key-here

# Logging
LOG_LEVEL=INFO
LOG_FORMAT=false  # false for human-readable, true for JSON
```

### Step 5: Run the Service

```bash
uvicorn main:app --reload --port 8000
```

**Expected output:**

```
INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Started server process
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

### Step 6: Verify Installation

Open a new terminal and test:

```bash
curl http://localhost:8000/
```

**Expected response:**

```json
{ "status": "ok" }
```

---

## Configuration

### Environment Variables Reference

| Variable          | Required | Default                 | Description                                              |
| ----------------- | -------- | ----------------------- | -------------------------------------------------------- |
| `GEMINI_API_KEY`  | ✅ Yes   | -                       | Google Gemini API key for AI summarization               |
| `SERVICE_TOKEN`   | ✅ Yes   | -                       | Authentication token for inter-service communication     |
| `BOT_API_URL`     | ✅ Yes   | `http://localhost:3000` | Bot service endpoint for audio retrieval                 |
| `BACKEND_API_URL` | ✅ Yes   | `http://localhost:5000` | Backend service endpoint for data persistence            |
| `CACHE_DIR`       | No       | `cache`                 | Directory path for local file caching                    |
| `LOG_LEVEL`       | No       | `INFO`                  | Logging level: DEBUG, INFO, WARNING, ERROR, CRITICAL     |
| `LOG_FORMAT`      | No       | `false`                 | Enable JSON logging (`true`) or human-readable (`false`) |

### Configuration Examples

#### Development Configuration

```env
LOG_LEVEL=DEBUG
LOG_FORMAT=false
CACHE_DIR=./cache
```

#### Production Configuration

```env
LOG_LEVEL=INFO
LOG_FORMAT=true
CACHE_DIR=/var/cache/dataprocessing
```

---

## Verification

### Health Check

```bash
curl http://localhost:8000/
```

**Expected:** `{"status": "ok"}`

### API Documentation

Visit the interactive API documentation:

```
http://localhost:8000/docs
```

This provides:

-   Interactive API testing
-   Request/response schemas
-   Endpoint descriptions
