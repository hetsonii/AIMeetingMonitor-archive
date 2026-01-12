# API Reference

Complete REST API documentation for the Discord Voice Bot.

## Base URL

```
http://localhost:3000/api
```

## Interactive Documentation

Access Swagger UI at: **http://localhost:3000/api-docs**

## Authentication

Currently, no authentication is required. For production deployment, consider adding:
- API keys
- OAuth2
- JWT tokens

## Response Format

### Success Response

```json
{
  "success": true,
  "message": "Operation successful",
  "data": { /* response data */ }
}
```

### Error Response

```json
{
  "success": false,
  "error": "Error message",
  "statusCode": 400
}
```

## Error Codes

| Code | Error Type | Description |
|------|------------|-------------|
| 400 | BadRequestError | Invalid request or bot not in voice channel |
| 404 | NotFoundError | Resource not found (guild, channel, session) |
| 422 | ValidationError | Request validation failed |
| 500 | InternalServerError | Server error |
| 503 | ServiceUnavailableError | Bot not ready |

---

## Endpoints

### Health Endpoint

#### GET /health

Check bot health and status.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-12-05T17:00:00.000Z",
  "uptime": 10.5,
  "bot": {
    "ready": true,
    "username": "VoiceBot",
    "tag": "VoiceBot#1234",
    "guilds": 5
  }
}
```

---

### Voice Endpoints

#### POST /voice/join

Join a Discord voice channel.

**Request Body:**
```json
{
  "guildId": "1429870683827212391",
  "channelId": "1429870683827212394"
}
```

**Validation:**
- `guildId`: Required, 17-19 digit string
- `channelId`: Required, 17-19 digit string

**Response:**
```json
{
  "success": true,
  "message": "Successfully joined voice channel",
  "data": {
    "guildId": "1429870683827212391",
    "guildName": "My Server",
    "channelId": "1429870683827212394",
    "channelName": "General Voice"
  }
}
```

**Errors:**
- `503`: Bot not ready
- `404`: Guild or channel not found
- `400`: Missing permissions or already in channel

---

#### POST /voice/leave

Leave a Discord voice channel.

**Request Body:**
```json
{
  "guildId": "1429870683827212391"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Successfully left voice channel",
  "data": {
    "guildId": "1429870683827212391",
    "guildName": "My Server"
  }
}
```

**Errors:**
- `400`: Not in voice channel
- `404`: Guild not found

---

#### GET /voice/connections

List all active voice connections.

**Response:**
```json
{
  "success": true,
  "data": {
    "count": 2,
    "connections": [
      {
        "guildId": "123",
        "guildName": "Server 1",
        "channelId": "456",
        "channelName": "General"
      },
      {
        "guildId": "789",
        "guildName": "Server 2",
        "channelId": "012",
        "channelName": "Voice Chat"
      }
    ]
  }
}
```

---

### Audio Endpoints

#### POST /audio/start

Start recording audio from voice channel.

**Request Body:**
```json
{
  "guildId": "1429870683827212391",
  "saveSeparateUsers": true
}
```

**Parameters:**
- `guildId`: Required, Discord server ID
- `saveSeparateUsers`: Optional, default `true`
  - `true`: Create separate MP3 for each user
  - `false`: Create single combined MP3

**Response:**
```json
{
  "success": true,
  "message": "Recording started successfully (MP3 format)",
  "data": {
    "sessionId": "MyServer_2025-12-05T10-30-00",
    "guildId": "1429870683827212391",
    "guildName": "My Server",
    "startTime": "2025-12-05T10:30:00.000Z",
    "recordingDir": "/app/recordings/MyServer_2025-12-05T10-30-00",
    "options": {
      "format": "mp3",
      "saveSeparateUsers": true
    }
  }
}
```

**Errors:**
- `400`: Not in voice channel or already recording
- `404`: Guild not found

---

#### POST /audio/stop

Stop recording and finalize audio files.

**Request Body:**
```json
{
  "guildId": "1429870683827212391"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Recording stopped successfully",
  "data": {
    "sessionId": "MyServer_2025-12-05T10-30-00",
    "duration": 600,
    "durationFormatted": "10m 0s",
    "participantCount": 3,
    "recordingsPath": "/app/recordings/MyServer_2025-12-05T10-30-00"
  }
}
```

**Processing Time:** 3-5 seconds for finalization

---

#### GET /audio/status/:guildId

Get recording status for a guild.

**Parameters:**
- `guildId`: Discord server ID

**Response (Active):**
```json
{
  "success": true,
  "data": {
    "recording": true,
    "sessionId": "MyServer_2025-12-05T10-30-00",
    "guildId": "1429870683827212391",
    "startTime": "2025-12-05T10:30:00.000Z",
    "duration": 120,
    "userCount": 3
  }
}
```

**Response (Inactive):**
```json
{
  "success": true,
  "data": {
    "recording": false
  }
}
```

---

#### GET /audio/recordings

List all active recording sessions.

**Response:**
```json
{
  "success": true,
  "data": {
    "count": 2,
    "recordings": [
      {
        "sessionId": "Server1_2025-12-05T10-00-00",
        "guildId": "111",
        "guildName": "Tech Team",
        "startTime": "2025-12-05T10:00:00.000Z",
        "duration": 300,
        "userCount": 5
      },
      {
        "sessionId": "Server2_2025-12-05T10-15-00",
        "guildId": "222",
        "guildName": "Marketing",
        "startTime": "2025-12-05T10:15:00.000Z",
        "duration": 180,
        "userCount": 3
      }
    ]
  }
}
```

---

#### GET /audio/sessions

List all recording sessions (past and active).

**Response:**
```json
{
  "success": true,
  "data": {
    "count": 10,
    "sessions": [
      {
        "sessionId": "MyServer_2025-12-05T10-30-00",
        "guildName": "My Server",
        "startTime": "2025-12-05T10:30:00.000Z",
        "endTime": "2025-12-05T10:40:00.000Z",
        "duration": 600,
        "participantCount": 3,
        "recordingMode": "separate"
      }
    ]
  }
}
```

---

#### GET /audio/sessions/:sessionId

Get detailed information about a specific session.

**Parameters:**
- `sessionId`: Session ID (e.g., `MyServer_2025-12-05T10-30-00`)

**Response:**
```json
{
  "success": true,
  "data": {
    "sessionId": "MyServer_2025-12-05T10-30-00",
    "guildName": "My Server",
    "startTime": "2025-12-05T10:30:00.000Z",
    "endTime": "2025-12-05T10:40:00.000Z",
    "duration": 600,
    "durationFormatted": "10m 0s",
    "participantCount": 3,
    "recordingMode": "separate",
    "recordings": {
      "combined": null,
      "users": [
        {
          "userId": "123456789",
          "username": "John",
          "directory": "123456789_John",
          "files": [
            {
              "filename": "John_recording.mp3",
              "path": "/recordings/MyServer_2025.../123456789_John/John_recording.mp3",
              "size": 1048576,
              "sizeFormatted": "1.00 MB"
            }
          ]
        }
      ]
    }
  }
}
```

---

#### GET /audio/sessions/:sessionId/analytics

Get analytics for a recording session.

**Parameters:**
- `sessionId`: Session ID

**Response:**
```json
{
  "success": true,
  "data": {
    "session": {
      "sessionId": "MyServer_2025-12-05T10-30-00",
      "totalDuration": 600,
      "totalDurationFormatted": "10m 0s",
      "participantCount": 3
    },
    "aggregateStats": {
      "totalSpeakingTime": 420,
      "totalSpeakingTimeFormatted": "7m 0s",
      "averageSpeakingTimePerUser": 140,
      "speakingCoverage": 70
    },
    "userAnalytics": [
      {
        "userId": "123456789",
        "username": "John",
        "rank": 1,
        "speakingTime": 200,
        "speakingTimeFormatted": "3m 20s",
        "speakingPercentage": 47.62,
        "participationScore": "High"
      },
      {
        "userId": "987654321",
        "username": "Sarah",
        "rank": 2,
        "speakingTime": 150,
        "speakingTimeFormatted": "2m 30s",
        "speakingPercentage": 35.71,
        "participationScore": "Medium"
      },
      {
        "userId": "555555555",
        "username": "Mike",
        "rank": 3,
        "speakingTime": 70,
        "speakingTimeFormatted": "1m 10s",
        "speakingPercentage": 16.67,
        "participationScore": "Low"
      }
    ],
    "insights": [
      {
        "type": "top_speaker",
        "message": "John was the most active speaker",
        "severity": "info",
        "details": {
          "username": "John",
          "speakingTime": "3m 20s",
          "percentage": 47.62
        }
      },
      {
        "type": "balanced",
        "message": "Meeting had balanced participation",
        "severity": "success",
        "details": {
          "participantCount": 3,
          "coverage": 70
        }
      }
    ]
  }
}
```

**Insight Types:**
- `top_speaker`: Most active participant
- `low_participation`: Participant with <10% speaking time
- `dominance`: One participant >50% speaking time
- `balanced`: Relatively balanced participation
- `high_activity`: >75% speaking coverage
- `low_activity`: <30% speaking coverage

---

#### GET /audio/sessions/:sessionId/download

Download combined recording MP3.

**Parameters:**
- `sessionId`: Session ID

**Response:**
- **Content-Type:** `audio/mpeg`
- **File:** `combined_recording.mp3`

**Example:**
```bash
curl -O http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T10-30-00/download
```

**Errors:**
- `404`: Session not found or no combined recording

---

#### GET /audio/sessions/:sessionId/users/:userDir/files/:fileName

Download individual user recording.

**Parameters:**
- `sessionId`: Session ID
- `userDir`: User directory (e.g., `123456789_John`)
- `fileName`: File name (e.g., `John_recording.mp3`)

**Response:**
- **Content-Type:** `audio/mpeg`
- **File:** User's MP3 recording

**Example:**
```bash
curl -O http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T10-30-00/users/123456789_John/files/John_recording.mp3
```

---

#### DELETE /audio/sessions/:sessionId

Delete a recording session and all associated files.

**Parameters:**
- `sessionId`: Session ID

**Response:**
```json
{
  "success": true,
  "message": "Session deleted successfully",
  "data": {
    "sessionId": "MyServer_2025-12-05T10-30-00"
  }
}
```

**Warning:** This permanently deletes:
- All MP3 recordings
- Session metadata
- Analytics data

---

## Rate Limiting

- **Limit:** 100 requests per 15 minutes per IP
- **Headers:**
  - `X-RateLimit-Limit`: 100
  - `X-RateLimit-Remaining`: 95
  - `X-RateLimit-Reset`: 1701792000

**Rate Limit Exceeded Response:**
```json
{
  "success": false,
  "error": "Too many requests, please try again later.",
  "statusCode": 429
}
```

## CORS

Cross-origin requests are allowed from:
- Development: `*` (all origins)
- Production: Configure via `CORS_ORIGIN` environment variable

## Request Examples

### Using cURL

```bash
# Health check
curl http://localhost:3000/api/health

# Join voice channel
curl -X POST http://localhost:3000/api/voice/join \
  -H "Content-Type: application/json" \
  -d '{"guildId": "123", "channelId": "456"}'

# Start recording
curl -X POST http://localhost:3000/api/audio/start \
  -H "Content-Type: application/json" \
  -d '{"guildId": "123", "saveSeparateUsers": true}'

# Get analytics
curl http://localhost:3000/api/audio/sessions/MyServer_2025-12-05/analytics
```

### Using JavaScript (fetch)

```javascript
// Start recording
const response = await fetch('http://localhost:3000/api/audio/start', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    guildId: '1429870683827212391',
    saveSeparateUsers: true
  })
});

const data = await response.json();
console.log(data);
```

### Using Python (requests)

```python
import requests

# Get all sessions
response = requests.get('http://localhost:3000/api/audio/sessions')
data = response.json()

print(data)
```