# System Architecture

## Overview

The **dataProcessing** module is designed as a stateless, event-driven microservice responsible for transforming raw meeting audio into structured intelligence. It acts as the "brain" of the AIMeetingMonitor platform, leveraging advanced AI models for transcription and reasoning.

## High-Level Design

```mermaid
graph TD
    User[User/Frontend] -->|Request Summary| API[FastAPI Service]

    subgraph "dataProcessing Module"
        API -->|1. Check Cache| Cache[(Local Cache)]
        API -->|2. Download Audio| BotService[Bot Service]
        API -->|3. Process Audio| AudioEngine[Audio Engine]
        AudioEngine -->|4. Transcribe| Whisper[Faster Whisper]
        Whisper -->|5. Summarize| Gemini[Google Gemini AI]
        API -->|6. Write Back| Backend[Backend Service]
    end

    BotService -->|Audio Stream| AudioEngine
    Whisper -->|Transcript| API
    Gemini -->|Structured Data| API
```

## Components

### 1. API Layer (`main.py`)

- **Framework**: FastAPI
- **Responsibility**: Request handling, validation, orchestration of the processing pipeline.
- **Key Features**:
  - Asynchronous request handling.
  - Integration with external services (Bot, Backend).
  - Caching logic.

### 2. Audio Engine (`utils/audio_utils.py`)

- **Tool**: FFmpeg
- **Responsibility**: Preprocessing raw audio for optimal transcription.
- **Pipeline**:
  1. **Format Conversion**: Ensure compatibility (MP3/WAV).
  2. **Noise Reduction**: Apply High-pass/Low-pass filters and `afftdn` (FFT-based denoising) to remove background noise.
  3. **Normalization**: Standardize audio levels.

### 3. Transcription Engine (`modules/transcription.py`)

- **Model**: Faster Whisper (`base.en` model, int8 quantization).
- **Responsibility**: Converting speech to text with timestamps.
- **Features**:
  - **Beam Search**: Improved accuracy.
  - **Segment-level timestamps**: For mapping text to audio time.

### 4. Intelligence Engine (`modules/summarise.py`)

- **Model**: Google Gemini 1.5 Flash.
- **Responsibility**: Understanding context and extracting structured data.
- **Outputs**:
  - **Summary**: Concise meeting overview.
  - **Action Items**: Tasks with assignees and deadlines.
  - **Decisions**: Key outcomes and rationale.
  - **Sentiment**: Overall meeting tone.

### 5. Utilities

- **Logger (`utils/logger.py`)**: Structured JSON logging for observability.
- **Metrics (`utils/metrics.py`)**: Performance tracking (execution time, counters).

## Data Flow

1. **Request**: Client requests a summary for `session_id`.
2. **Cache Check**: System checks if `summary` exists in `cache/`. If yes, return immediately.
3. **Audio Acquisition**: System fetches audio from `BOT_API_URL`.
4. **Preprocessing**: Audio is denoised using FFmpeg.
5. **Transcription**: Whisper model converts audio to text segments.
6. **Analysis**: Transcript is sent to Gemini AI with a strict system prompt to generate JSON output.
7. **Persistence**:
   - Transcript and Summary are saved to `cache/`.
   - Results are pushed to `BACKEND_API_URL` for permanent storage.
8. **Response**: Structured JSON is returned to the client.
