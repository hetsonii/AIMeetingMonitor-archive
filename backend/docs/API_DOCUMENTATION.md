# API Documentation

This document provides comprehensive documentation for all API endpoints available in the AIMeetingMonitor backend. Each endpoint is described with its HTTP method, path, request format, and response examples.

---

## Table of Contents

- [Authentication](#authentication)
  - [Login](#login)
  - [Logout](#logout)
  - [Verify User](#verify-user)
  - [Resend Verification Email](#resend-verification-email)
  - [Generate Password Reset](#generate-password-reset)
  - [Reset Password](#reset-password)
  - [Get Security Questions](#get-security-questions)
  - [Check Password](#check-password)
- [User Management](#user-management)
  - [Create User](#create-user)
  - [Update User](#update-user)
  - [Delete User](#delete-user)
  - [Get User Info](#get-user-info)
  - [Check Security Answers](#check-security-answers)
- [Meetings](#meetings)
  - [Add Meeting](#add-meeting)
  - [Get Meetings](#get-meetings)
  - [Update Meeting](#update-meeting)
  - [Delete Meeting](#delete-meeting)
  - [Get Stats](#get-stats)
  - [Get Dashboard](#get-dashboard)
  - [Get Mood Trend](#get-mood-trend)
  - [Join Meeting](#join-meeting)
  - [Leave Meeting](#leave-meeting)
- [Highlights](#highlights)
  - [Get Highlights](#get-highlights)
  - [Add Highlight](#add-highlight)
  - [Update Highlight](#update-highlight)
  - [Delete Highlight](#delete-highlight)
- [Calendar](#calendar)
  - [Add Calendar Item](#add-calendar-item)
  - [Get Calendar Items](#get-calendar-items)
  - [Delete Calendar Item](#delete-calendar-item)
- [Internal APIs](#internal-apis)
  - [Meeting Analysis (Internal)](#meeting-analysis-internal)

---

## Common Response Format

All API responses follow a consistent JSON format:

**Success Response:**
```json
{
  "success": true,
  "data": { ... }
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "ERROR_CODE",
  "message": "Detailed error message (optional)"
}
```

---

## Authentication

### Login

Authenticates a user and creates a session.

- **Method:** `POST`
- **Path:** `/api/login_user`
- **Authentication:** None

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecureP@ss123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "fullname": "John Doe",
    "username": "johndoe",
    "email": "user@example.com",
    "organization": "Acme Corp"
  }
}
```

**Error Responses:**
- `400` - Invalid input or user not found
- `401` - Invalid password or email not verified

---

### Logout

Terminates the current user session.

- **Method:** `POST`
- **Path:** `/api/logout_user`
- **Authentication:** Required (session)

**Request Body:** None

**Success Response (200):**
```json
{
  "success": true
}
```

---

### Verify User

Verifies a user's email address using the token sent via email.

- **Method:** `GET`
- **Path:** `/api/verify_user/<token>`
- **Authentication:** None

**URL Parameters:**
- `token` - The verification token received via email

**Success Response:** Redirects to frontend verification success page.

**Error Response:** Redirects to frontend verification error page.

---

### Resend Verification Email

Resends the email verification link to the logged-in user.

- **Method:** `GET`
- **Path:** `/api/resend_verification_email`
- **Authentication:** Required (session)

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - User already verified
- `500` - Failed to send email

---

### Generate Password Reset

Initiates the password reset process by sending a reset link to the user's email.

- **Method:** `POST`
- **Path:** `/api/generate_reset`
- **Authentication:** None

**Request Body:**
```json
{
  "email": "user@example.com",
  "secqs": [
    {
      "question": "What is your pet's name?",
      "answer": "Fluffy"
    },
    {
      "question": "What city were you born in?",
      "answer": "New York"
    }
  ]
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input or user not found
- `401` - Security questions do not match

---

### Reset Password

Resets the user's password using the reset token.

- **Method:** `POST`
- **Path:** `/api/reset_password/<token>`
- **Authentication:** None

**URL Parameters:**
- `token` - The password reset token received via email

**Request Body:**
```json
{
  "password": "NewSecureP@ss456"
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid or expired token, or weak password

---

### Get Security Questions

Retrieves available security questions for registration or password reset.

- **Method:** `GET`
- **Path:** `/api/get_security_questions`
- **Authentication:** None

**Success Response (200):**
```json
{
  "success": true,
  "questions": [
    {
      "id": 1,
      "question": "What is your pet's name?"
    },
    {
      "id": 2,
      "question": "What city were you born in?"
    },
    {
      "id": 3,
      "question": "What is your mother's maiden name?"
    }
  ]
}
```

---

### Check Password

Validates the current user's password (for sensitive operations).

- **Method:** `POST`
- **Path:** `/api/check_password`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "password": "CurrentP@ss123"
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input
- `401` - Password does not match

---

## User Management

### Create User

Registers a new user account.

- **Method:** `PUT`
- **Path:** `/api/create_user`
- **Authentication:** None

**Request Body:**
```json
{
  "fullname": "John Doe",
  "username": "johndoe",
  "password": "SecureP@ss123",
  "email": "user@example.com",
  "organization": "Acme Corp",
  "secqs": [
    {
      "question": "What is your pet's name?",
      "answer": "Fluffy"
    },
    {
      "question": "What city were you born in?",
      "answer": "New York"
    }
  ]
}
```

**Password Requirements:**
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one digit
- At least one special character (!@#$%^&*(),.?":{}|<>)

**Success Response (200):**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "fullname": "John Doe",
    "username": "johndoe",
    "email": "user@example.com",
    "organization": "Acme Corp"
  }
}
```

**Error Responses:**
- `400` - Invalid input, email already exists, or weak password

---

### Update User

Updates the authenticated user's profile information.

- **Method:** `POST`
- **Path:** `/api/update_user`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "secqs_answers": [
    {
      "question": "What is your pet's name?",
      "answer": "Fluffy"
    }
  ],
  "fullname": "John Smith",
  "username": "johnsmith",
  "email": "newemail@example.com",
  "organization": "New Corp",
  "password": "NewSecureP@ss456",
  "secqs": [
    {
      "question": "What is your favorite color?",
      "answer": "Blue"
    }
  ]
}
```

**Success Response (200):**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "fullname": "John Smith",
    "username": "johnsmith",
    "email": "newemail@example.com",
    "organization": "New Corp"
  }
}
```

**Error Responses:**
- `400` - Invalid input or security questions don't match
- `401` - Invalid security answers

---

### Delete User

Deletes the authenticated user's account permanently.

- **Method:** `DELETE`
- **Path:** `/api/delete_user`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "secqs_answers": [
    {
      "question": "What is your pet's name?",
      "answer": "Fluffy"
    }
  ]
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input
- `401` - Invalid security answers

---

### Get User Info

Retrieves the authenticated user's profile information.

- **Method:** `GET`
- **Path:** `/api/user_info`
- **Authentication:** Required (session)

**Success Response (200):**
```json
{
  "success": true,
  "user": {
    "id": 1,
    "fullname": "John Doe",
    "username": "johndoe",
    "email": "user@example.com",
    "organization": "Acme Corp",
    "secqs": [
      {
        "question": "What is your pet's name?"
      },
      {
        "question": "What city were you born in?"
      }
    ]
  }
}
```

---

### Check Security Answers

Validates the user's security question answers.

- **Method:** `POST`
- **Path:** `/api/check_security_answers`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "secqs_answers": [
    {
      "question": "What is your pet's name?",
      "answer": "Fluffy"
    }
  ]
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input
- `401` - Security answers do not match

---

## Meetings

### Add Meeting

Creates a new meeting entry.

- **Method:** `POST`
- **Path:** `/api/add_meeting`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "title": "Weekly Team Standup",
  "description": "Regular weekly sync meeting for the development team",
  "link": "https://meet.google.com/abc-defg-hij",
  "start_time": "2024-01-15T09:00:00Z",
  "end_time": "2024-01-15T10:00:00Z",
  "add_to_calendar": true
}
```

**Success Response (200):**
```json
{
  "success": true,
  "meeting": {
    "id": 1,
    "title": "Weekly Team Standup",
    "description": "Regular weekly sync meeting for the development team",
    "link": "https://meet.google.com/abc-defg-hij",
    "start_time": "2024-01-15T09:00:00+00:00",
    "end_time": "2024-01-15T10:00:00+00:00",
    "state": "upcoming",
    "created_at": "2024-01-10T15:30:00+00:00"
  }
}
```

**Error Responses:**
- `400` - Invalid input or validation error

---

### Get Meetings

Retrieves a list of the user's meetings with optional filtering.

- **Method:** `GET`
- **Path:** `/api/get_meetings`
- **Authentication:** Required (session)

**Query Parameters:**
- `page` (optional) - Page number for pagination (default: 1)
- `per_page` (optional) - Items per page (default: 10, max: 100)
- `state` (optional) - Filter by meeting state: `upcoming`, `recording`, `analyzed`
- `start_date` (optional) - Filter meetings after this date (ISO format)
- `end_date` (optional) - Filter meetings before this date (ISO format)

**Example Request:**
```
GET /api/get_meetings?page=1&per_page=10&state=analyzed
```

**Success Response (200):**
```json
{
  "success": true,
  "meetings": [
    {
      "id": 1,
      "title": "Weekly Team Standup",
      "description": "Regular weekly sync meeting",
      "link": "https://meet.google.com/abc-defg-hij",
      "start_time": "2024-01-15T09:00:00+00:00",
      "end_time": "2024-01-15T10:00:00+00:00",
      "state": "analyzed",
      "sentiment": "positive",
      "sentiment_score": 0.75,
      "created_at": "2024-01-10T15:30:00+00:00",
      "participants": [
        {
          "id": 1,
          "name": "John Doe",
          "participation_percent": 45.5,
          "role": "host"
        }
      ],
      "highlight_count": 5
    }
  ],
  "total": 25,
  "page": 1,
  "per_page": 10
}
```

---

### Update Meeting

Updates an existing meeting's details.

- **Method:** `POST`
- **Path:** `/api/update_meeting`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "id": 1,
  "title": "Updated Team Standup",
  "description": "Updated description",
  "link": "https://meet.google.com/new-link",
  "start_time": "2024-01-16T09:00:00Z",
  "end_time": "2024-01-16T10:00:00Z"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "meeting": {
    "id": 1,
    "title": "Updated Team Standup",
    "description": "Updated description",
    "link": "https://meet.google.com/new-link",
    "start_time": "2024-01-16T09:00:00+00:00",
    "end_time": "2024-01-16T10:00:00+00:00",
    "state": "upcoming"
  }
}
```

**Error Responses:**
- `400` - Invalid input or meeting not found

---

### Delete Meeting

Deletes a meeting and all associated data.

- **Method:** `POST`
- **Path:** `/api/delete_meeting`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "id": 1
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input or meeting not found

---

### Get Stats

Retrieves aggregated statistics for the user's meetings.

- **Method:** `GET`
- **Path:** `/api/get_stats`
- **Authentication:** Required (session)

**Success Response (200):**
```json
{
  "success": true,
  "stats": {
    "total_meetings": 50,
    "total_hours": 75.5,
    "avg_sentiment_score": 0.65,
    "meetings_by_state": {
      "upcoming": 5,
      "recording": 1,
      "analyzed": 44
    },
    "highlight_counts": {
      "action_item": 120,
      "decision": 45,
      "question": 30
    }
  }
}
```

---

### Get Dashboard

Retrieves dashboard data including recent meetings and upcoming events.

- **Method:** `GET`
- **Path:** `/api/dashboard`
- **Authentication:** Required (session)

**Success Response (200):**
```json
{
  "success": true,
  "recent_meetings": [
    {
      "id": 1,
      "title": "Team Standup",
      "start_time": "2024-01-15T09:00:00+00:00",
      "sentiment": "positive"
    }
  ],
  "upcoming_meetings": [
    {
      "id": 2,
      "title": "Planning Session",
      "start_time": "2024-01-20T14:00:00+00:00"
    }
  ],
  "pending_action_items": 15,
  "total_meetings_this_week": 8
}
```

---

### Get Mood Trend

Retrieves sentiment/mood trend data over time.

- **Method:** `GET`
- **Path:** `/api/mood_trend`
- **Authentication:** Required (session)

**Query Parameters:**
- `days` (optional) - Number of days to look back (default: 30)

**Success Response (200):**
```json
{
  "success": true,
  "trend": [
    {
      "date": "2024-01-01",
      "avg_sentiment_score": 0.72,
      "meeting_count": 3
    },
    {
      "date": "2024-01-02",
      "avg_sentiment_score": 0.65,
      "meeting_count": 2
    }
  ]
}
```

---

### Join Meeting

Initiates the bot to join and record a meeting.

- **Method:** `GET`
- **Path:** `/api/join_meeting`
- **Authentication:** Required (session)

**Query Parameters:**
- `id` - The meeting ID to join

**Example Request:**
```
GET /api/join_meeting?id=1
```

**Success Response (200):**
```json
{
  "success": true,
  "recording_session_id": "session_abc123"
}
```

**Error Responses:**
- `400` - Meeting not found or invalid state
- `500` - Failed to initiate recording bot

---

### Leave Meeting

Instructs the bot to leave an ongoing meeting recording.

- **Method:** `GET`
- **Path:** `/api/leave_meeting`
- **Authentication:** Required (session)

**Query Parameters:**
- `id` - The meeting ID to leave

**Example Request:**
```
GET /api/leave_meeting?id=1
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Meeting not found or not currently recording

---

## Highlights

### Get Highlights

Retrieves highlights for a specific meeting.

- **Method:** `GET`
- **Path:** `/api/get_highlights`
- **Authentication:** Required (session)

**Query Parameters:**
- `meeting_id` - The meeting ID to get highlights for
- `type` (optional) - Filter by highlight type: `action_item`, `decision`, `question`, etc.

**Example Request:**
```
GET /api/get_highlights?meeting_id=1&type=action_item
```

**Success Response (200):**
```json
{
  "success": true,
  "highlights": [
    {
      "id": 1,
      "highlight_type": "action_item",
      "description": "Complete the API documentation",
      "highlight_time": "2024-01-15T09:30:00+00:00",
      "status": "pending",
      "priority": "high",
      "transcript_from": 150,
      "transcript_to": 200,
      "participants": [
        {
          "id": 1,
          "name": "John Doe"
        }
      ]
    }
  ]
}
```

---

### Add Highlight

Creates a new highlight for a meeting.

- **Method:** `POST`
- **Path:** `/api/add_highlight`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "meeting_id": 1,
  "highlight_type": "action_item",
  "description": "Review the pull request by Friday",
  "highlight_time": "2024-01-15T09:45:00Z",
  "transcript_from": 250,
  "transcript_to": 300,
  "summary_from": 50,
  "summary_to": 60,
  "participants": [1, 2]
}
```

**Success Response (200):**
```json
{
  "success": true,
  "highlight": {
    "id": 2,
    "highlight_type": "action_item",
    "description": "Review the pull request by Friday",
    "highlight_time": "2024-01-15T09:45:00+00:00",
    "status": null,
    "transcript_from": 250,
    "transcript_to": 300,
    "participants": [
      {
        "id": 1,
        "name": "John Doe"
      },
      {
        "id": 2,
        "name": "Jane Smith"
      }
    ]
  }
}
```

**Error Responses:**
- `400` - Invalid input, meeting not found, or participant not found

---

### Update Highlight

Updates an existing highlight.

- **Method:** `POST`
- **Path:** `/api/update_highlight`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "id": 1,
  "description": "Updated action item description",
  "status": "completed",
  "priority": "low",
  "participants": [1]
}
```

**Success Response (200):**
```json
{
  "success": true,
  "highlight": {
    "id": 1,
    "highlight_type": "action_item",
    "description": "Updated action item description",
    "status": "completed",
    "priority": "low",
    "participants": [
      {
        "id": 1,
        "name": "John Doe"
      }
    ]
  }
}
```

**Error Responses:**
- `400` - Invalid input or highlight not found

---

### Delete Highlight

Deletes a highlight from a meeting.

- **Method:** `POST`
- **Path:** `/api/delete_highlight`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "id": 1
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input or highlight not found

---

## Calendar

### Add Calendar Item

Adds an item to the user's calendar.

- **Method:** `POST`
- **Path:** `/api/add_calendar_item`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "id": 1,
  "type": "meeting"
}
```

**Field Descriptions:**
- `id` - The ID of the item to add (e.g., meeting ID or highlight ID)
- `type` - The type of item: `meeting` or `highlight`

**Success Response (200):**
```json
{
  "success": true,
  "calendar_item": {
    "id": 1,
    "type": "meeting",
    "created_at": "2024-01-15T10:00:00+00:00"
  }
}
```

**Error Responses:**
- `400` - Invalid input or item not found

---

### Get Calendar Items

Retrieves all calendar items for the authenticated user.

- **Method:** `GET`
- **Path:** `/api/get_calendar_items`
- **Authentication:** Required (session)

**Query Parameters:**
- `start_date` (optional) - Filter items after this date
- `end_date` (optional) - Filter items before this date

**Success Response (200):**
```json
{
  "success": true,
  "calendar_items": [
    {
      "id": 1,
      "type": "meeting",
      "title": "Weekly Team Standup",
      "start_time": "2024-01-15T09:00:00+00:00",
      "end_time": "2024-01-15T10:00:00+00:00"
    },
    {
      "id": 2,
      "type": "highlight",
      "title": "Review PR",
      "due_date": "2024-01-20T17:00:00+00:00"
    }
  ]
}
```

---

### Delete Calendar Item

Removes an item from the user's calendar.

- **Method:** `POST`
- **Path:** `/api/delete_calendar_item`
- **Authentication:** Required (session)

**Request Body:**
```json
{
  "id": 1
}
```

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `400` - Invalid input or calendar item not found

---

## Internal APIs

### Meeting Analysis (Internal)

Updates a meeting with analysis results from the recording bot. This is an internal API called by the recording/analysis service.

- **Method:** `POST`
- **Path:** `/api/internal/meeting_analysis`
- **Authentication:** Service Token (via `X-Service-Token` header)

**Request Headers:**
```
X-Service-Token: <SERVICE_TOKEN>
```

**Request Body:**
```json
{
  "recording_session_id": "session_abc123",
  "summary": "The team discussed project milestones and assigned action items for the upcoming sprint.",
  "transcript": "Full meeting transcript text...",
  "sentiment": "positive",
  "sentiment_score": 0.78,
  "participants": [
    {
      "name": "John Doe",
      "joined_at": "2024-01-15T09:00:00Z",
      "left_at": "2024-01-15T10:00:00Z",
      "small_summary": "Presented Q1 roadmap and facilitated discussion",
      "participation_percent": 45.5,
      "role": "host"
    },
    {
      "name": "Jane Smith",
      "joined_at": "2024-01-15T09:02:00Z",
      "left_at": "2024-01-15T10:00:00Z",
      "small_summary": "Provided updates on backend development",
      "participation_percent": 30.2,
      "role": "participant"
    }
  ],
  "highlights": [
    {
      "type": "action_item",
      "description": "Complete API documentation by Friday",
      "highlight_time": "2024-01-15T09:30:00Z",
      "transcript_from": 150,
      "transcript_to": 200,
      "summary_from": 25,
      "summary_to": 30,
      "status": "pending",
      "priority": "high",
      "participants": ["John Doe"]
    },
    {
      "type": "decision",
      "description": "Approved migration to PostgreSQL 15",
      "highlight_time": "2024-01-15T09:45:00Z",
      "transcript_from": 300,
      "transcript_to": 350,
      "summary_from": 50,
      "summary_to": 55,
      "participants": ["John Doe", "Jane Smith"]
    }
  ]
}
```

**Field Descriptions:**

- `recording_session_id` (required) - Unique identifier for the recording session
- `summary` (optional) - Overall meeting summary text
- `transcript` (optional) - Full transcript of the meeting
- `sentiment` (optional) - Overall sentiment: `positive`, `neutral`, `negative`
- `sentiment_score` (optional) - Numeric sentiment score (0.0 to 1.0)
- `participants` (optional) - Array of participant objects with attendance and contribution data
- `highlights` (optional) - Array of highlight objects (action items, decisions, questions, etc.)

**Participant Object Fields:**
- `name` (required) - Participant's display name
- `joined_at` (optional) - When participant joined (ISO 8601 format)
- `left_at` (optional) - When participant left (ISO 8601 format)
- `small_summary` (optional) - Brief summary of participant's contributions
- `participation_percent` (optional) - Percentage of total speaking time
- `role` (optional) - Participant role (e.g., "host", "participant", "presenter")

**Highlight Object Fields:**
- `type` (required) - Type of highlight: `action_item`, `decision`, `question`, `issue`, etc.
- `description` (required) - Description of the highlight
- `highlight_time` (optional) - Timestamp when highlight occurred
- `transcript_from` (optional) - Starting character position in transcript
- `transcript_to` (optional) - Ending character position in transcript
- `summary_from` (optional) - Starting character position in summary
- `summary_to` (optional) - Ending character position in summary
- `status` (optional) - Status for action items: `pending`, `in_progress`, `completed`
- `priority` (optional) - Priority level: `low`, `medium`, `high`
- `participants` (optional) - Array of participant names associated with this highlight

**Success Response (200):**
```json
{
  "success": true
}
```

**Error Responses:**
- `401` - Missing or invalid service token
- `400` - Invalid input or missing recording_session_id
- `404` - Meeting not found for the given recording_session_id
- `500` - Server error during processing

**Notes:**
- This endpoint requires a valid `SERVICE_TOKEN` configured via environment variable
- The endpoint will clear existing participants and highlights before adding new data
- If `recording_session_id` doesn't match a meeting, it will attempt to match by meeting ID as a fallback
- The meeting state is automatically updated to `"analyzed"` upon successful processing
- All existing participants and highlights are replaced with the new data provided

---

## Error Codes

The following error codes may be returned by the API:

| Error Code | Description |
|------------|-------------|
| `INVALID_INPUT` | The request body is malformed or missing required fields |
| `USER_NOT_FOUND` | The specified user does not exist |
| `INVALID_PASSWORD` | The provided password is incorrect |
| `WEAK_PASSWORD` | The password does not meet strength requirements |
| `EMAIL_NOT_VERIFIED` | The user's email has not been verified |
| `EMAIL_ALREADY_EXISTS` | A user with this email already exists |
| `MEETING_NOT_FOUND` | The specified meeting does not exist |
| `INVALID_HIGHLIGHT` | The specified highlight does not exist |
| `UNAUTHORIZED` | Authentication is required or session has expired |
| `SECURITY_QUESTIONS_MISMATCH` | The security answers are incorrect |
| `SERVER_ERROR` | An internal server error occurred |

---

## Authentication Notes

Most endpoints require session-based authentication. The session is established after a successful login and is maintained via cookies. Ensure that:

1. The client includes cookies in all requests (`credentials: 'include'` for fetch API)
2. CORS is properly configured if the frontend is on a different domain
3. Sessions expire after a period of inactivity (configured server-side)

---
