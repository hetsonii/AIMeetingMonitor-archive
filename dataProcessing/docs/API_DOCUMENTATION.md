# API Documentation

Base URL: `http://localhost:8000` (default)

## Endpoints

### 1. Health Check

Check if the service is running.

- **URL**: `/`
- **Method**: `GET`
- **Response**:
  ```json
  {
    "status": "ok"
  }
  ```

---

### 2. Generate Meeting Summary

Generates a structured summary, action items, and insights from a meeting recording. This endpoint handles audio downloading, transcription, and AI summarization.

- **URL**: `/generate-summary/{session_id}`
- **Method**: `GET`
- **Parameters**:
  - `session_id` (path, required): The unique identifier for the meeting session.
  - `force` (query, optional): If `true`, bypasses cache and regenerates the summary. Default: `false`.

- **Success Response (200 OK)**:
  Returns a JSON object conforming to the `AIResponse` schema.

  ```json
  {
    "summary": "The team discussed the Q4 roadmap...",
    "sentiment": "positive",
    "sentiment_score": 0.85,
    "action_items": [
      {
        "description": "Update API documentation",
        "deadline": "2023-12-01",
        "assignee": "John Doe",
        "priority": "High"
      }
    ],
    "decisions": [
      {
        "description": "Adopt PostgreSQL for the new microservice",
        "context": "Better support for relational data",
        "stakeholders": ["Backend Team"],
        "impact": "Requires migration plan"
      }
    ],
    "risks": [],
    "follow_ups": [],
    "key_notes": []
  }
  ```

- **Error Responses**:
  - `500 Internal Server Error`: If processing fails (download, transcription, or AI generation).
    ```json
    {
      "error": "Failed to download audio..."
    }
    ```

---

### 3. Get Transcript

Retrieves the raw transcript segments for a meeting.

- **URL**: `/api/meetings/{session_id}/transcript`
- **Method**: `GET`
- **Parameters**:
  - `session_id` (path, required): The unique identifier for the meeting session.
  - `force` (query, optional): If `true`, bypasses cache. Default: `false`.

- **Success Response (200 OK)**:
  Returns a list of transcript segments.

  ```json
  [
    {
      "id": "seg-1",
      "ts": 0.0,
      "speaker": "Speaker",
      "text": "Hello everyone, let's start the meeting.",
      "meetingId": "session-123"
    },
    {
      "id": "seg-2",
      "ts": 5.2,
      "speaker": "Speaker",
      "text": "Today we are discussing the new feature launch.",
      "meetingId": "session-123"
    }
  ]
  ```

- **Error Responses**:
  - `500 Internal Server Error`: If transcription fails.

---

## Data Models

### ActionItem

| Field         | Type              | Description                       |
| ------------- | ----------------- | --------------------------------- |
| `description` | string            | What needs to be done.            |
| `deadline`    | string (optional) | ISO-8601 date string.             |
| `assignee`    | string (optional) | Owner responsible for the action. |
| `priority`    | string (optional) | Relative priority label.          |

### Decision

| Field          | Type                    | Description                      |
| -------------- | ----------------------- | -------------------------------- |
| `description`  | string                  | The decision that was made.      |
| `context`      | string (optional)       | Supporting context or rationale. |
| `stakeholders` | list[string] (optional) | People or teams impacted.        |
| `impact`       | string (optional)       | Expected impact of the decision. |

### Risk

| Field         | Type              | Description              |
| ------------- | ----------------- | ------------------------ |
| `description` | string            | Risk or concern raised.  |
| `severity`    | string (optional) | Severity label.          |
| `mitigation`  | string (optional) | Mitigation or next step. |

## Error Handling

All endpoints return standard HTTP status codes:

- `200`: Success
- `500`: Internal Server Error (check `error` field in response body for details)

## Caching

The service implements file-based caching for transcripts and summaries.

- **Cache Directory**: Configurable via `CACHE_DIR` env var (default: `cache/`).
- **Cache Keys**: `{session_id}_transcript.json` and `{session_id}_summary.json`.
- **Invalidation**: Use `force=true` query parameter to bypass and overwrite cache.
