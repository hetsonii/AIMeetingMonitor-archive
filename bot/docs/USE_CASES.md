# Use Cases & Scenarios

Real-world scenarios and workflows for using the Discord Voice Bot.

## Scenario 1: Record Team Meeting (Separate Audio Files)

**Goal:** Record a team meeting where you need individual audio files for each participant.

**Use Case:** Transcription, analysis, or individual feedback

### Steps

1. **Join Voice Channel**
```bash
curl -X POST http://localhost:3000/api/voice/join \
  -H "Content-Type: application/json" \
  -d '{
    "guildId": "1429870683827212391",
    "channelId": "1429870683827212394"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Successfully joined voice channel"
}
```

2. **Start Recording (Separate Mode)**
```bash
curl -X POST http://localhost:3000/api/audio/start \
  -H "Content-Type: application/json" \
  -d '{
    "guildId": "1429870683827212391",
    "saveSeparateUsers": true
  }'
```

3. **Monitor Recording Status**
```bash
curl http://localhost:3000/api/audio/status/1429870683827212391
```

**Response:**
```json
{
  "success": true,
  "data": {
    "recording": true,
    "sessionId": "MyServer_2025-12-05T10-30-00",
    "duration": 120,
    "userCount": 3
  }
}
```

4. **Conduct Meeting** (Users speak in voice channel)

5. **Stop Recording**
```bash
curl -X POST http://localhost:3000/api/audio/stop \
  -H "Content-Type: application/json" \
  -d '{"guildId": "1429870683827212391"}'
```

6. **View Session Details**
```bash
curl http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T10-30-00
```

7. **Download Individual Recordings**
```bash
# John's audio
curl -O http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T10-30-00/users/123456_John/files/John_recording.mp3

# Sarah's audio
curl -O http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T10-30-00/users/789012_Sarah/files/Sarah_recording.mp3
```

8. **Analyze Participation**
```bash
curl http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T10-30-00/analytics
```

### Result

- ✅ Individual MP3 files for each participant
- ✅ Speaking time analytics per user
- ✅ Participation metrics and insights
- ✅ AI-generated meeting summary

---

## Scenario 2: Record Podcast (Combined Audio)

**Goal:** Record a podcast episode with single audio file.

**Use Case:** Direct upload to podcast platforms, simple editing

### Steps

1. **Join Voice Channel** (same as Scenario 1)

2. **Start Recording (Combined Mode)**
```bash
curl -X POST http://localhost:3000/api/audio/start \
  -H "Content-Type: application/json" \
  -d '{
    "guildId": "1429870683827212391",
    "saveSeparateUsers": false
  }'
```

**Key Difference:** `saveSeparateUsers: false`

3. **Record Podcast** (All participants speak)

4. **Stop Recording**
```bash
curl -X POST http://localhost:3000/api/audio/stop \
  -H "Content-Type: application/json" \
  -d '{"guildId": "1429870683827212391"}'
```

5. **Download Single Combined File**
```bash
curl -O http://localhost:3000/api/audio/sessions/MyServer_2025-12-05T14-00-00/download
```

### Result

- ✅ Single `combined_recording.mp3` with all participants
- ✅ Analytics showing individual speaking times
- ✅ Ready for direct upload to podcast platforms

---

## Scenario 3: Monitor Multiple Server Recordings

**Goal:** Manage recordings across multiple Discord servers simultaneously.

**Use Case:** Multi-server bot deployment, team management

### Steps

1. **Start Multiple Recordings**

```bash
# Server 1 - Tech Team
curl -X POST http://localhost:3000/api/voice/join \
  -d '{"guildId": "111", "channelId": "222"}'
curl -X POST http://localhost:3000/api/audio/start \
  -d '{"guildId": "111"}'

# Server 2 - Marketing
curl -X POST http://localhost:3000/api/voice/join \
  -d '{"guildId": "333", "channelId": "444"}'
curl -X POST http://localhost:3000/api/audio/start \
  -d '{"guildId": "333"}'

# Server 3 - Sales
curl -X POST http://localhost:3000/api/voice/join \
  -d '{"guildId": "555", "channelId": "666"}'
curl -X POST http://localhost:3000/api/audio/start \
  -d '{"guildId": "555"}'
```

2. **Monitor All Active Recordings**
```bash
curl http://localhost:3000/api/audio/recordings
```

**Response:**
```json
{
  "success": true,
  "data": {
    "count": 3,
    "recordings": [
      {
        "sessionId": "TechTeam_2025-12-05T10-00-00",
        "guildName": "Tech Team",
        "duration": 300,
        "userCount": 5
      },
      {
        "sessionId": "Marketing_2025-12-05T10-15-00",
        "guildName": "Marketing",
        "duration": 180,
        "userCount": 3
      },
      {
        "sessionId": "Sales_2025-12-05T10-30-00",
        "guildName": "Sales",
        "duration": 90,
        "userCount": 4
      }
    ]
  }
}
```

3. **Check Specific Server Status**
```bash
# Tech Team
curl http://localhost:3000/api/audio/status/111

# Marketing
curl http://localhost:3000/api/audio/status/333
```

4. **Stop Specific Recording**
```bash
curl -X POST http://localhost:3000/api/audio/stop \
  -d '{"guildId": "111"}'
```

5. **List All Voice Connections**
```bash
curl http://localhost:3000/api/voice/connections
```

### Result

- ✅ Simultaneous recording across multiple servers
- ✅ Centralized monitoring dashboard data
- ✅ Individual control per server

---

## Scenario 4: Analyze Meeting Participation

**Goal:** After a meeting, analyze participation patterns for balanced discussions.

**Use Case:** Team retrospectives, meeting quality assessment

### Steps

1. **List All Past Sessions**
```bash
curl http://localhost:3000/api/audio/sessions
```

2. **Get Detailed Analytics**
```bash
curl http://localhost:3000/api/audio/sessions/TeamMeeting_2025-12-05T09-00-00/analytics
```

**Response:**
```json
{
  "success": true,
  "data": {
    "session": {
      "sessionId": "TeamMeeting_2025-12-05T09-00-00",
      "totalDuration": 1800,
      "participantCount": 5
    },
    "aggregateStats": {
      "totalSpeakingTime": 1350,
      "averageSpeakingTimePerUser": 270,
      "speakingCoverage": 75
    },
    "userAnalytics": [
      {
        "username": "Manager",
        "rank": 1,
        "speakingTime": 900,
        "speakingPercentage": 66.67,
        "participationScore": "High"
      },
      {
        "username": "Developer1",
        "rank": 2,
        "speakingTime": 270,
        "speakingPercentage": 20.00,
        "participationScore": "Medium"
      },
      {
        "username": "Developer2",
        "rank": 3,
        "speakingTime": 180,
        "speakingPercentage": 13.33,
        "participationScore": "Low"
      }
    ],
    "insights": [
      {
        "type": "dominance",
        "message": "One participant dominated the conversation",
        "severity": "warning",
        "details": {
          "username": "Manager",
          "percentage": 66.67
        }
      },
      {
        "type": "low_participation",
        "message": "Some participants had low engagement",
        "severity": "warning",
        "details": {
          "usernames": ["Developer2"],
          "percentage": 13.33
        }
      },
      {
        "type": "high_activity",
        "message": "High speaking activity detected",
        "severity": "success",
        "details": {
          "coverage": 75
        }
      }
    ]
  }
}
```

### Interpretation

**Findings:**
- ⚠️ Manager dominated at 66.67% speaking time
- ⚠️ Developer2 only spoke for 13.33% of meeting
- ✅ 75% speaking coverage (good engagement overall)

**Recommendations:**
- Encourage more balanced participation
- Ask quieter members for input
- Consider round-robin speaking format

---

## Scenario 5: Clean Up Old Recordings

**Goal:** Free up disk space by removing old recording sessions.

**Use Case:** Storage management, GDPR compliance

### Steps

1. **List All Sessions**
```bash
curl http://localhost:3000/api/audio/sessions
```

**Response:**
```json
{
  "success": true,
  "data": {
    "count": 50,
    "sessions": [
      {
        "sessionId": "OldMeeting_2025-11-01T10-00-00",
        "guildName": "Tech Team",
        "startTime": "2025-11-01T10:00:00.000Z"
      },
      // ... more sessions
    ]
  }
}
```

2. **Identify Old Sessions** (e.g., >30 days old)

3. **Delete Specific Session**
```bash
curl -X DELETE http://localhost:3000/api/audio/sessions/OldMeeting_2025-11-01T10-00-00
```

**Response:**
```json
{
  "success": true,
  "message": "Session deleted successfully"
}
```

4. **Verify Deletion**
```bash
curl http://localhost:3000/api/audio/sessions
# Session should no longer appear
```

### Bulk Deletion Script

```bash
#!/bin/bash
# delete_old_sessions.sh

# Get all sessions
SESSIONS=$(curl -s http://localhost:3000/api/audio/sessions | jq -r '.data.sessions[].sessionId')

# Delete sessions older than 30 days
for SESSION in $SESSIONS; do
  # Extract date from session ID
  DATE=$(echo $SESSION | grep -oP '\d{4}-\d{2}-\d{2}')
  
  # Calculate age in days
  AGE=$(( ($(date +%s) - $(date -d $DATE +%s)) / 86400 ))
  
  if [ $AGE -gt 30 ]; then
    echo "Deleting old session: $SESSION (Age: $AGE days)"
    curl -X DELETE http://localhost:3000/api/audio/sessions/$SESSION
  fi
done
```

---

## Scenario 6: Automated Daily Standup Recording

**Goal:** Automatically record daily standup meetings.

**Use Case:** Team standups, automated documentation

### Setup

Create a scheduled task/cron job:

```bash
# cron_standup.sh
#!/bin/bash

GUILD_ID="1429870683827212391"
CHANNEL_ID="1429870683827212394"
API_URL="http://localhost:3000/api"

# Join voice channel
curl -X POST $API_URL/voice/join \
  -H "Content-Type: application/json" \
  -d "{\"guildId\": \"$GUILD_ID\", \"channelId\": \"$CHANNEL_ID\"}"

# Wait 2 seconds
sleep 2

# Start recording
curl -X POST $API_URL/audio/start \
  -H "Content-Type: application/json" \
  -d "{\"guildId\": \"$GUILD_ID\", \"saveSeparateUsers\": true}"

# Wait 15 minutes (standup duration)
sleep 900

# Stop recording
curl -X POST $API_URL/audio/stop \
  -H "Content-Type: application/json" \
  -d "{\"guildId\": \"$GUILD_ID\"}"

# Leave voice channel
curl -X POST $API_URL/voice/leave \
  -H "Content-Type: application/json" \
  -d "{\"guildId\": \"$GUILD_ID\"}"
```

### Crontab Entry

```bash
# Run Monday-Friday at 9:00 AM
0 9 * * 1-5 /path/to/cron_standup.sh
```

---

## Scenario 7: Export Analytics to Spreadsheet

**Goal:** Export meeting analytics for reporting.

**Use Case:** Management reports, team metrics

### Script

```python
import requests
import csv
from datetime import datetime

API_URL = "http://localhost:3000/api"

# Get all sessions
sessions = requests.get(f"{API_URL}/audio/sessions").json()

# Prepare CSV
with open('meeting_analytics.csv', 'w', newline='') as csvfile:
    writer = csv.writer(csvfile)
    writer.writerow(['Session', 'Date', 'Duration', 'Participants', 
                     'Top Speaker', 'Speaking %', 'Coverage %'])
    
    for session in sessions['data']['sessions']:
        session_id = session['sessionId']
        
        # Get analytics
        analytics = requests.get(
            f"{API_URL}/audio/sessions/{session_id}/analytics"
        ).json()
        
        data = analytics['data']
        
        # Extract metrics
        top_speaker = data['userAnalytics'][0]
        
        writer.writerow([
            session_id,
            session['startTime'],
            data['session']['totalDurationFormatted'],
            data['session']['participantCount'],
            top_speaker['username'],
            f"{top_speaker['speakingPercentage']:.1f}%",
            f"{data['aggregateStats']['speakingCoverage']:.1f}%"
        ])

print("Analytics exported to meeting_analytics.csv")
```

---

## Best Practices

### Recording Quality

1. **Ensure Stable Connection**: Bot should have low latency to Discord
2. **Monitor Disk Space**: 1MB per minute per user
3. **Test First**: Do a test recording before important meetings
4. **Separate Mode for Transcription**: Individual files work better with transcription services

### Analytics Interpretation

1. **Dominance (>50%)**: One person speaking too much
2. **Low Participation (<10%)**: Engagement issue
3. **Coverage (<30%)**: Long silent periods, meeting may be inefficient
4. **Balanced**: Healthy participation across members

### Storage Management

1. **Regular Cleanup**: Delete sessions >30 days
2. **Archive Important Meetings**: Move to cloud storage
3. **Monitor Disk Usage**: Set up alerts
4. **Compression**: MP3 at 128kbps is good balance

### Security

1. **Private Channels**: Only record in authorized channels
2. **Announce Recording**: Let participants know
3. **Delete Sensitive Data**: Remove recordings with confidential info
4. **Access Control**: Protect API endpoints in production