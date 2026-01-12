
import datetime
import os
import re
import traceback

import requests
from app.constants import BOT_URL
from app.models.meeting import Meeting

KNOWLEDGE_API_URL = os.getenv("KNOWLEDGE_API_URL", "http://127.0.0.1:8000")


def do_start(session, m: Meeting, user_override=False):
    print("Starting meeting", m.id)
    try:
        guild_id, channel_id = re.search(r'discord.com/channels/(\d+)/(\d+)', m.link).groups()
        response = requests.post(BOT_URL+"/api/voice/join", json={
            "guildId": guild_id,
            "channelId": channel_id,
        })
        if response.status_code != 200:
            print(f"Failed to notify bot for meeting {m.id}")
            return False
        response = requests.post(BOT_URL+"/api/audio/start", json={
            "guildId": guild_id,
            "saveSeparateUsers": True,
        })
        if response.status_code != 200:
            print(f"Failed to start recording for meeting {m.id}")
            return False
        try:
            resp_json = response.json()
            session_id = resp_json.get("data", {}).get("sessionId")
            if session_id:
                m.recording_session_id = session_id
        except Exception:
            pass  # Optional: session_id extraction is non-critical
        m.state = "in_progress"
        m.bot_join_time = datetime.datetime.now(datetime.timezone.utc)
        m.user_override_join = user_override
        session.commit()
        return True
    except Exception as e:
        traceback.print_exc()
        session.rollback()
        return False

def do_stop(session, m):
    # discord://discord.com/channels/<guild_id>/<voice_channel_id>
    print("Stopping meeting", m.id)
    try:
        guild_id, channel_id = re.search(r'discord.com/channels/(\d+)/(\d+)', m.link).groups()
        
        # Check if recording is active
        response = requests.get(BOT_URL+f"/api/audio/status/{guild_id}")
        if response.status_code != 200:
            print(f"Unable to get recording status {m.id}")
            m.state = "completed_error"
            m.bot_leave_time = datetime.datetime.now(datetime.timezone.utc)
            session.commit()
            return False
        resp_json  = response.json()
        if resp_json["data"]["isRecording"] == False:
            print(f"Guild isnt being recorded {m.id}")
            m.state = "completed_error"
            m.bot_leave_time = datetime.datetime.now(datetime.timezone.utc)
            session.commit()
            return False
        
        # Stop recording
        response = requests.post(BOT_URL+f"/api/audio/stop", json={
            "guildId": guild_id,
        })
        if response.status_code != 200:
            print(f"Failed to stop recording for meeting {m.id}")
            # maybe already stopped, proceed to notify leave
        
        # Notify bot to leave
        response = requests.post(BOT_URL+"/api/voice/leave", json={
            "guildId": guild_id,
        })
        if response.status_code != 200:
            print(f"Failed to notify bot to leave meeting {m.id}")
            # maybe already left, proceed
        
        # Success
        print("Successfully stopped meeting", m.id)
        m.state = "completed"
        m.bot_leave_time = datetime.datetime.now(datetime.timezone.utc)
        session.commit()

  
        if m.recording_session_id:
            try:
                resp = requests.get(
                    f"{KNOWLEDGE_API_URL.rstrip('/')}/generate-summary/{m.recording_session_id}",
                    timeout=None,
                )
                print(f"Summary generation response for meeting {m.id}: {resp.status_code} - {resp.text}")
            except Exception:
                traceback.print_exc()
                pass  # Optional: summary generation failure is non-critical
        return True
    except Exception as e:
        traceback.print_exc()
        m.state = "completed_error"
        session.commit()
        return False
