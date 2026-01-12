# Use Cases

This document provides practical use cases and examples for the Data Processing API, demonstrating how to integrate AI-powered transcription and summarization into your meeting workflow.

## Table of Contents

-   [Overview](#overview)
-   [Basic Use Cases](#basic-use-cases)
-   [Advanced Use Cases](#advanced-use-cases)
-   [Integration Patterns](#integration-patterns)
-   [Error Handling](#error-handling)
-   [Best Practices](#best-practices)

---

## Overview

The Data Processing API provides two core capabilities:

1. **Transcription**: Convert audio recordings to timestamped text segments
2. **Summarization**: Generate AI-powered insights with action items, decisions, and sentiment analysis

Both endpoints support caching to optimize performance and reduce API costs.

---

## Basic Use Cases

### Use Case 1: Get Meeting Transcript

**Scenario**: You need a timestamped transcript of a recorded meeting for documentation or review.

**Endpoint**: `GET /api/meetings/{session_id}/transcript`

**Example Request**:

```bash
curl "http://localhost:8000/api/meetings/meeting-2024-12-05/transcript"
```

**Example Response**:

```json
[
    {
        "id": "seg-1",
        "ts": 0.0,
        "speaker": "Speaker",
        "text": "Good morning everyone, let's start today's standup.",
        "meetingId": "meeting-2024-12-05"
    },
    {
        "id": "seg-2",
        "ts": 3.5,
        "speaker": "Speaker",
        "text": "I completed the user authentication feature yesterday.",
        "meetingId": "meeting-2024-12-05"
    }
]
```

**Use Case**:

-   Create meeting minutes
-   Search through meeting content
-   Display real-time captions
-   Archive meeting discussions

---

### Use Case 2: Generate Meeting Summary

**Scenario**: After a meeting, you want an AI-generated summary with action items and key decisions.

**Endpoint**: `GET /generate-summary/{session_id}`

**Example Request**:

```bash
curl "http://localhost:8000/generate-summary/meeting-2024-12-05"
```

**Example Response**:

```json
{
    "summary": "The team held their daily standup discussing progress on the authentication feature, database migration, and upcoming sprint planning. Key blockers were identified and action items assigned.",
    "sentiment": "positive",
    "sentiment_score": 0.82,
    "action_items": [
        {
            "description": "Complete database migration script",
            "deadline": "2024-12-08",
            "assignee": "Alice Johnson",
            "priority": "High"
        },
        {
            "description": "Review pull request for authentication module",
            "deadline": "2024-12-06",
            "assignee": "Bob Smith",
            "priority": "Medium"
        }
    ],
    "decisions": [
        {
            "description": "Postpone sprint planning to Friday",
            "context": "Waiting for product requirements clarification",
            "stakeholders": ["Development Team", "Product Manager"],
            "impact": "One-day delay in sprint kickoff"
        }
    ],
    "risks": [
        {
            "description": "Database migration may affect production uptime",
            "severity": "Medium",
            "mitigation": "Schedule migration during off-peak hours with rollback plan"
        }
    ],
    "follow_ups": [],
    "key_notes": [],
    "references": []
}
```

**Use Case**:

-   Automated meeting minutes
-   Task tracking integration
-   Team communication
-   Project management updates

---

### Use Case 3: Force Regenerate (Bypass Cache)

**Scenario**: The meeting audio was updated or you want to regenerate the summary with the latest AI model.

**Endpoint**: `GET /generate-summary/{session_id}?force=true`

**Example Request**:

```bash
curl "http://localhost:8000/generate-summary/meeting-2024-12-05?force=true"
```

**Behavior**:

-   Ignores cached results
-   Downloads fresh audio from Bot API
-   Regenerates transcription and summary
-   Updates cache with new results

**Use Case**:

-   Audio file was corrected or enhanced
-   Testing different AI prompts
-   Debugging transcription issues
-   Manual cache invalidation

---

## Advanced Use Cases

### Use Case 4: Automated Meeting Pipeline

**Scenario**: Automatically process meetings as they end and send summaries to team channels.

**Workflow**:

1. Meeting ends → Bot stops recording
2. Backend triggers Data Processing API
3. Summary generated with action items
4. Results posted to Slack/Teams
5. Action items synced to Jira/Asana

**Implementation**:

```python
import requests
import time

def process_meeting_pipeline(session_id):
    """Complete meeting processing pipeline"""

    # Step 1: Get transcript
    print(f"Processing meeting: {session_id}")
    transcript_url = f"http://localhost:8000/api/meetings/{session_id}/transcript"
    transcript_response = requests.get(transcript_url)

    if transcript_response.status_code != 200:
        print(f"Failed to get transcript: {transcript_response.json()}")
        return None

    segments = transcript_response.json()
    print(f"Received {len(segments)} transcript segments")

    # Step 2: Generate summary
    summary_url = f"http://localhost:8000/generate-summary/{session_id}"
    summary_response = requests.get(summary_url)

    if summary_response.status_code != 200:
        print(f"Failed to generate summary: {summary_response.json()}")
        return None

    summary = summary_response.json()
    print(f"Generated summary with {len(summary['action_items'])} action items")

    # Step 3: Post to communication channels
    post_to_slack(summary)

    # Step 4: Create tasks in project management tool
    for action_item in summary['action_items']:
        create_jira_task(action_item)

    return summary

def post_to_slack(summary):
    """Post summary to Slack channel"""
    slack_webhook = "https://hooks.slack.com/services/YOUR/WEBHOOK/URL"

    message = {
        "text": "📝 Meeting Summary",
        "blocks": [
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": f"*Summary:*\n{summary['summary']}"
                }
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": f"*Sentiment:* {summary['sentiment']} ({summary['sentiment_score']:.0%})"
                }
            },
            {
                "type": "section",
                "text": {
                    "type": "mrkdwn",
                    "text": "*Action Items:*\n" + "\n".join([
                        f"• {item['description']} - {item.get('assignee', 'Unassigned')} (Due: {item.get('deadline', 'TBD')})"
                        for item in summary['action_items']
                    ])
                }
            }
        ]
    }

    requests.post(slack_webhook, json=message)

def create_jira_task(action_item):
    """Create Jira task from action item"""
    jira_api = "https://your-domain.atlassian.net/rest/api/3/issue"

    task = {
        "fields": {
            "project": {"key": "PROJ"},
            "summary": action_item['description'],
            "description": f"From meeting. Priority: {action_item.get('priority', 'Medium')}",
            "issuetype": {"name": "Task"},
            "assignee": {"name": action_item.get('assignee', 'unassigned')},
            "duedate": action_item.get('deadline')
        }
    }

    # Make authenticated request to Jira API
    # requests.post(jira_api, json=task, auth=('email', 'api_token'))
    pass

# Usage
process_meeting_pipeline("meeting-2024-12-05")
```

---

### Use Case 5: Real-Time Transcript Display

**Scenario**: Display live transcript during or after a meeting for accessibility or review.

**Implementation**:

```javascript
// Frontend: Real-time transcript viewer
async function displayTranscript(sessionId) {
    const response = await fetch(
        `http://localhost:8000/api/meetings/${sessionId}/transcript`
    );
    const segments = await response.json();

    const transcriptContainer = document.getElementById('transcript');
    transcriptContainer.innerHTML = '';

    segments.forEach((segment) => {
        const segmentDiv = document.createElement('div');
        segmentDiv.className = 'transcript-segment';

        const timestamp = formatTimestamp(segment.ts);
        const speaker = segment.speaker;
        const text = segment.text;

        segmentDiv.innerHTML = `
      <span class="timestamp">[${timestamp}]</span>
      <span class="speaker">${speaker}:</span>
      <span class="text">${text}</span>
    `;

        transcriptContainer.appendChild(segmentDiv);
    });
}

function formatTimestamp(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Auto-refresh every 30 seconds during live meeting
let refreshInterval = setInterval(() => {
    displayTranscript('current-meeting-id');
}, 30000);
```

---

### Use Case 6: Meeting Analytics Dashboard

**Scenario**: Build a dashboard showing meeting metrics, sentiment trends, and action item completion rates.

**Implementation**:

```python
import requests
from datetime import datetime, timedelta
import pandas as pd

def analyze_meetings(session_ids):
    """Analyze multiple meetings for dashboard metrics"""

    meetings_data = []

    for session_id in session_ids:
        summary_url = f"http://localhost:8000/generate-summary/{session_id}"
        response = requests.get(summary_url)

        if response.status_code == 200:
            summary = response.json()
            meetings_data.append({
                'session_id': session_id,
                'sentiment': summary['sentiment'],
                'sentiment_score': summary['sentiment_score'],
                'action_items_count': len(summary['action_items']),
                'decisions_count': len(summary['decisions']),
                'risks_count': len(summary['risks']),
                'high_priority_actions': sum(
                    1 for item in summary['action_items']
                    if item.get('priority') == 'High'
                )
            })

    # Create DataFrame for analysis
    df = pd.DataFrame(meetings_data)

    # Calculate metrics
    metrics = {
        'total_meetings': len(df),
        'avg_sentiment_score': df['sentiment_score'].mean(),
        'total_action_items': df['action_items_count'].sum(),
        'total_decisions': df['decisions_count'].sum(),
        'total_risks': df['risks_count'].sum(),
        'positive_meetings': (df['sentiment'] == 'positive').sum(),
        'negative_meetings': (df['sentiment'] == 'negative').sum(),
    }

    return metrics, df

# Get last week's meetings
last_week_sessions = [
    'meeting-2024-12-01',
    'meeting-2024-12-02',
    'meeting-2024-12-03',
    'meeting-2024-12-04',
    'meeting-2024-12-05'
]

metrics, data = analyze_meetings(last_week_sessions)
print(f"Weekly Metrics: {metrics}")
```

---

### Use Case 7: Multi-Language Support

**Scenario**: Process meetings in different languages and translate summaries.

**Implementation**:

```python
import requests
from googletrans import Translator

def process_multilingual_meeting(session_id, target_language='en'):
    """Process meeting and translate summary to target language"""

    # Get summary in original language
    summary_url = f"http://localhost:8000/generate-summary/{session_id}"
    response = requests.get(summary_url)
    summary = response.json()

    # Translate summary if needed
    if target_language != 'en':
        translator = Translator()

        # Translate main summary
        summary['summary'] = translator.translate(
            summary['summary'],
            dest=target_language
        ).text

        # Translate action items
        for item in summary['action_items']:
            item['description'] = translator.translate(
                item['description'],
                dest=target_language
            ).text

        # Translate decisions
        for decision in summary['decisions']:
            decision['description'] = translator.translate(
                decision['description'],
                dest=target_language
            ).text

    return summary

# Process Spanish meeting and translate to English
summary_en = process_multilingual_meeting('meeting-es-001', target_language='en')
```

---

## Integration Patterns

### Pattern 1: Webhook Integration

**Scenario**: Trigger processing when Bot API completes recording.

```python
from fastapi import FastAPI, BackgroundTasks
import requests

app = FastAPI()

@app.post("/webhook/recording-complete")
async def handle_recording_complete(
    session_id: str,
    background_tasks: BackgroundTasks
):
    """Webhook endpoint called by Bot API when recording stops"""

    # Process in background to return quickly
    background_tasks.add_task(process_meeting, session_id)

    return {"status": "processing", "session_id": session_id}

def process_meeting(session_id: str):
    """Background task to process meeting"""

    # Generate summary
    summary_url = f"http://localhost:8000/generate-summary/{session_id}"
    response = requests.get(summary_url)

    if response.status_code == 200:
        summary = response.json()

        # Store in database
        save_to_database(session_id, summary)

        # Notify stakeholders
        notify_participants(session_id, summary)
```

---

### Pattern 2: Batch Processing

**Scenario**: Process multiple meetings overnight for reporting.

```python
import requests
from concurrent.futures import ThreadPoolExecutor, as_completed

def batch_process_meetings(session_ids, max_workers=5):
    """Process multiple meetings in parallel"""

    results = {}

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all tasks
        future_to_session = {
            executor.submit(get_summary, session_id): session_id
            for session_id in session_ids
        }

        # Collect results as they complete
        for future in as_completed(future_to_session):
            session_id = future_to_session[future]
            try:
                summary = future.result()
                results[session_id] = summary
                print(f"✓ Processed {session_id}")
            except Exception as e:
                print(f"✗ Failed {session_id}: {e}")
                results[session_id] = None

    return results

def get_summary(session_id):
    """Get summary for a single meeting"""
    url = f"http://localhost:8000/generate-summary/{session_id}"
    response = requests.get(url, timeout=300)  # 5 min timeout
    response.raise_for_status()
    return response.json()

# Process 100 meetings in parallel
session_ids = [f"meeting-{i:04d}" for i in range(1, 101)]
results = batch_process_meetings(session_ids, max_workers=10)
```

---

### Pattern 3: Retry with Exponential Backoff

**Scenario**: Handle transient failures gracefully.

```python
import requests
import time
from tenacity import retry, stop_after_attempt, wait_exponential

@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=4, max=60)
)
def get_summary_with_retry(session_id):
    """Get summary with automatic retry on failure"""

    url = f"http://localhost:8000/generate-summary/{session_id}"
    response = requests.get(url, timeout=180)

    if response.status_code == 500:
        # Retry on server errors
        raise Exception(f"Server error: {response.json()}")

    response.raise_for_status()
    return response.json()

# Usage
try:
    summary = get_summary_with_retry("meeting-123")
    print("Summary generated successfully")
except Exception as e:
    print(f"Failed after retries: {e}")
```

---

## Error Handling

### Common Error Scenarios

#### 1. Audio Download Failure

**Error**:

```json
{
    "error": "Failed to download audio: Connection refused"
}
```

**Causes**:

-   Bot API is down
-   Invalid session ID
-   Network connectivity issues

**Solution**:

```python
def safe_get_summary(session_id):
    try:
        response = requests.get(
            f"http://localhost:8000/generate-summary/{session_id}",
            timeout=300
        )

        if response.status_code == 500:
            error = response.json().get('error', '')

            if 'download audio' in error.lower():
                print("Bot API unavailable. Retrying in 30 seconds...")
                time.sleep(30)
                return safe_get_summary(session_id)  # Retry

            raise Exception(f"Processing failed: {error}")

        return response.json()

    except requests.exceptions.Timeout:
        print("Request timed out. Meeting may be very long.")
        return None
```

---

#### 2. Transcription Failure

**Error**:

```json
{
    "error": "Failed to transcribe audio: Invalid audio format"
}
```

**Causes**:

-   Corrupted audio file
-   Unsupported audio format
-   FFmpeg not available

**Solution**:

-   Verify audio file integrity
-   Convert to supported format (MP3, WAV)
-   Check FFmpeg installation

---

#### 3. AI API Quota Exceeded

**Error**:

```json
{
    "error": "Failed to generate summary: API quota exceeded"
}
```

**Causes**:

-   Google Gemini API rate limit reached
-   Daily quota exhausted

**Solution**:

```python
def handle_quota_exceeded(session_id):
    """Handle quota exceeded gracefully"""

    # Try to get cached result
    transcript_url = f"http://localhost:8000/api/meetings/{session_id}/transcript"
    transcript_response = requests.get(transcript_url)

    if transcript_response.status_code == 200:
        # Return transcript only
        return {
            "status": "partial",
            "message": "AI summary unavailable due to quota. Transcript provided.",
            "transcript": transcript_response.json()
        }

    # Schedule for retry later
    schedule_retry(session_id, delay_hours=24)
    return {"status": "queued", "message": "Scheduled for processing tomorrow"}
```

---

## Best Practices

### 1. **Use Caching Effectively**

✅ **Do**:

-   Let cache serve repeated requests
-   Use `force=false` (default) for normal operations
-   Cache results in your application layer

❌ **Don't**:

-   Use `force=true` unnecessarily
-   Bypass cache for every request
-   Ignore cached results

---

### 2. **Handle Long-Running Requests**

✅ **Do**:

-   Set appropriate timeouts (3-5 minutes)
-   Process in background tasks
-   Show progress indicators to users

❌ **Don't**:

-   Use default short timeouts
-   Block user interface
-   Assume instant responses

```python
# Good: Async processing
@app.post("/meetings/{session_id}/process")
async def process_meeting(session_id: str, background_tasks: BackgroundTasks):
    background_tasks.add_task(generate_and_notify, session_id)
    return {"status": "processing"}

# Bad: Blocking request
@app.post("/meetings/{session_id}/process")
def process_meeting(session_id: str):
    summary = requests.get(f"http://localhost:8000/generate-summary/{session_id}")
    return summary.json()  # User waits 2-3 minutes
```

---

### 3. **Implement Proper Error Handling**

✅ **Do**:

-   Check HTTP status codes
-   Parse error messages
-   Implement retry logic
-   Log failures for debugging

❌ **Don't**:

-   Ignore errors
-   Assume success
-   Retry indefinitely

---

### 4. **Monitor Performance**

✅ **Do**:

-   Track processing times
-   Monitor cache hit rates
-   Alert on failures
-   Analyze sentiment trends

```python
import time
import logging

def monitored_request(session_id):
    start_time = time.time()

    try:
        response = requests.get(
            f"http://localhost:8000/generate-summary/{session_id}"
        )

        duration = time.time() - start_time

        logging.info(f"Summary generated in {duration:.2f}s for {session_id}")

        return response.json()

    except Exception as e:
        logging.error(f"Failed to process {session_id}: {e}")
        raise
```

---

### 5. **Optimize for Scale**

✅ **Do**:

-   Use batch processing for multiple meetings
-   Implement rate limiting
-   Process during off-peak hours
-   Use connection pooling

```python
from requests.adapters import HTTPAdapter
from requests.packages.urllib3.util.retry import Retry

def create_session():
    """Create session with connection pooling and retries"""
    session = requests.Session()

    retry = Retry(
        total=3,
        backoff_factor=1,
        status_forcelist=[500, 502, 503, 504]
    )

    adapter = HTTPAdapter(
        max_retries=retry,
        pool_connections=10,
        pool_maxsize=20
    )

    session.mount('http://', adapter)
    session.mount('https://', adapter)

    return session

# Reuse session for multiple requests
session = create_session()
for session_id in meeting_ids:
    response = session.get(f"http://localhost:8000/generate-summary/{session_id}")
```

---

## Summary

The Data Processing API provides powerful AI capabilities for meeting transcription and summarization. By following these use cases and best practices, you can:

-   ✅ Automate meeting documentation
-   ✅ Extract actionable insights
-   ✅ Integrate with existing workflows
-   ✅ Build analytics dashboards
-   ✅ Scale to handle multiple meetings
-   ✅ Handle errors gracefully

For more information, see:

-   [API Documentation](./API_DOCUMENTATION.md)
-   [Installation Guide](./INSTALLATION.md)
-   [Architecture Overview](./ARCHITECTURE.md)
