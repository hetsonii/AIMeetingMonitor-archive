"""Cache and audio download utilities for data processing."""

import os
import json
import requests
from typing import Tuple, Optional, Dict, Any
from utils.logger import get_logger

logger = get_logger(__name__)

# Constants
HTTP_OK = 200
REQUEST_TIMEOUT = 15
DOWNLOAD_TIMEOUT = 120
SESSION_TIMEOUT = 30


def ensure_cache_dir(cache_dir: str = None):
    """Ensure the cache directory exists."""
    if cache_dir is None:
        cache_dir = os.getenv("CACHE_DIR", "cache")
    if not os.path.exists(cache_dir):
        os.makedirs(cache_dir, exist_ok=True)


def cache_path(session_id: str, kind: str, cache_dir: str = None) -> str:
    """Generate the cache file path for a given session and kind."""
    if cache_dir is None:
        cache_dir = os.getenv("CACHE_DIR", "cache")
    safe_id = session_id.replace("/", "_")
    return os.path.join(cache_dir, f"{safe_id}_{kind}.json")


def load_cache(session_id: str, kind: str, cache_dir: str = None):
    """Load cached data for a session and kind if it exists."""
    path = cache_path(session_id, kind, cache_dir)
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                logger.debug(f"Cache hit for {session_id}/{kind}")
                return data
        except Exception as e:
            logger.warning(f"Failed to load cache for {session_id}/{kind}: {e}")
            return None
    logger.debug(f"Cache miss for {session_id}/{kind}")
    return None


def save_cache(session_id: str, kind: str, payload, cache_dir: str = None):
    """Save data to cache for a session and kind."""
    try:
        if cache_dir is None:
            cache_dir = os.getenv("CACHE_DIR", "cache")
        ensure_cache_dir(cache_dir)
        path = cache_path(session_id, kind, cache_dir)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        logger.debug(f"Saved cache for {session_id}/{kind}")
    except Exception as e:
        logger.warning(f"Failed to save cache for {session_id}/{kind}: {e}")


def write_back(session_id: str, summary, transcription: str, segments: str = None):
    print(summary)
    """Push summary/transcript/highlights to backend if service token is set."""
    service_token = os.getenv("SERVICE_TOKEN")
    backend_api_url = os.getenv("BACKEND_API_URL", "http://127.0.0.1:5000")
    print(backend_api_url, transcription)
    if not service_token:
        logger.debug("No SERVICE_TOKEN set, skipping backend write-back")
        return
    logger.info(f"Writing back results for session {session_id} to backend")
    headers = {"X-Service-Token": service_token, "Content-Type": "application/json"}

    summary_dict = summary if isinstance(summary, dict) else {}

    # Collect participant names from action items
    participant_names = set()
    for ai in summary_dict.get("action_items") or []:
        name = (ai.get("assignee") or "").strip()
        if name and name.lower() != "unassigned":
            participant_names.add(name)
    participants_payload = [{"name": name} for name in sorted(participant_names)]

    # Build highlights payload
    highlights_payload = []
    for ai in summary_dict.get("action_items") or []:
        highlights_payload.append(
            {
                "type": "action_item",
                "description": ai.get("description") or "",
                "highlight_time": ai.get("deadline"),
                "status": "open",
                "priority": ai.get("priority"),
                "participants": [ai.get("assignee")] if ai.get("assignee") else [],
            }
        )
    for dec in summary_dict.get("decisions") or []:
        highlights_payload.append(
            {
                "type": "decision",
                "description": dec.get("description") or "",
            }
        )
    for ref in summary_dict.get("references") or []:
        highlights_payload.append(
            {
                "type": "reference",
                "description": ref.get("description") or "",
            }
        )

    payload = {
        "recording_session_id": session_id,
        "summary": summary_dict.get("summary"),
        "sentiment": summary_dict.get("sentiment"),
        "sentiment_score": summary_dict.get("sentiment_score"),
        "transcript": (
            json.dumps(segments, ensure_ascii=False) if segments else transcription
        ),
        "participants": participants_payload,
        "highlights": highlights_payload,
    }

    try:
        response = requests.post(
            f"{backend_api_url.rstrip('/')}/api/internal/meeting_analysis",
            json=payload,
            headers=headers,
            timeout=REQUEST_TIMEOUT,
        )
        logger.info(
            f"Meeting analysis write-back completed "
            f"with status {response.status_code}"
        )
        if response.status_code != HTTP_OK:
            logger.warning(f"Backend response: {response.text}")
    except Exception as e:
        import traceback
        traceback.print_exc()
        logger.error(f"Failed to write meeting analysis to backend: {e}")


def write_back_error(session_id: str, error_message: str):
    """Push error information to backend."""
    service_token = os.getenv("SERVICE_TOKEN")
    backend_api_url = os.getenv("BACKEND_API_URL", "http://127.0.0.1:5000")
    
    if not service_token:
        logger.debug("No SERVICE_TOKEN set, skipping error write-back")
        return
    
    logger.info(f"Writing back error for session {session_id} to backend")
    headers = {"X-Service-Token": service_token, "Content-Type": "application/json"}
    
    payload = {
        "recording_session_id": session_id,
        "error": True,
        "error_message": error_message
    }
    
    try:
        response = requests.post(
            f"{backend_api_url.rstrip('/')}/api/internal/meeting_analysis",
            json=payload,
            headers=headers,
            timeout=REQUEST_TIMEOUT,
        )
        logger.info(
            f"Error write-back completed with status {response.status_code}"
        )
        if response.status_code != HTTP_OK:
            logger.warning(f"Backend response: {response.text}")
    except Exception as e:
        logger.error(f"Failed to write error to backend: {e}")


def validate_audio_response(res: requests.Response, label: str) -> bytes:
    """Validate that an audio download response is valid."""
    if res.status_code != HTTP_OK:
        raise ValueError(
            f"{label} download failed ({res.status_code}): " f"{res.text[:200]}"
        )
    content_type = res.headers.get("content-type", "")
    if not res.content:
        raise ValueError(f"{label} download is empty")
    if "audio" not in content_type and "octet-stream" not in content_type:
        raise ValueError(f"{label} unexpected content-type: {content_type}")
    return res.content


def _try_combined_download(
    bot_api_url: str, session_id: str
) -> Optional[Tuple[bytes, str]]:
    """Try to download combined recording."""
    combined_url = f"{bot_api_url}/api/audio/sessions/{session_id}/download"
    try:
        logger.debug(f"Attempting combined recording: {combined_url}")
        res = requests.get(combined_url, timeout=DOWNLOAD_TIMEOUT)
        audio_bytes = validate_audio_response(res, "combined")
        logger.info(
            f"Successfully downloaded combined recording " f"({len(audio_bytes)} bytes)"
        )
        return audio_bytes, f"temp_audio_{session_id}.mp3"
    except Exception as e:
        logger.warning(f"Combined recording download failed: {e}")
        return None


def _get_user_tracks(bot_api_url: str, session_id: str) -> list:
    """Get list of user track paths and names from session data."""
    session_url = f"{bot_api_url}/api/audio/sessions/{session_id}"
    session_res = requests.get(session_url, timeout=SESSION_TIMEOUT)

    if session_res.status_code != HTTP_OK:
        raise ValueError(f"session lookup failed ({session_res.status_code})")

    payload = session_res.json()
    session_data = payload.get("data") or payload
    user_tracks = []

    for user in session_data.get("users", []):
        user_name = user.get("username", "Unknown")
        files = user.get("files") or []
        for item in files:
            path = item.get("path") if isinstance(item, dict) else item
            if path:
                user_tracks.append({"name": user_name, "path": path})
        if user.get("filePath"):
            user_tracks.append({"name": user_name, "path": user["filePath"]})

    if not user_tracks:
        raise ValueError("no user recording paths found")
    
    logger.debug(f"Found {len(user_tracks)} user tracks")
    return user_tracks


def _try_user_track_download(
    bot_api_url: str, track_path: str
) -> Optional[Tuple[bytes, str]]:
    """Try to download a specific user track."""
    try:
        fallback_url = (
            f"{bot_api_url.rstrip('/')}/{track_path.lstrip('/')}"
            if track_path.startswith("/")
            else track_path
        )
        logger.debug(f"Trying fallback URL: {fallback_url}")
        res = requests.get(fallback_url, timeout=DOWNLOAD_TIMEOUT)
        audio_bytes = validate_audio_response(res, "fallback user track")

        if len(audio_bytes) == 0:
            raise ValueError("fallback user track download is empty")

        file_name = os.path.basename(track_path) or "temp_audio.mp3"
        logger.info(
            f"Successfully downloaded fallback track " f"({len(audio_bytes)} bytes)"
        )
        return audio_bytes, file_name
    except Exception as e:
        logger.debug(f"Fallback download failed for {track_path}: {e}")
        return None


def download_audio(session_id: str, bot_api_url: str = None) -> Tuple[bytes, str]:
    """Download audio for a session.

    Tries combined recording first, then falls back to individual tracks.
    """
    if bot_api_url is None:
        bot_api_url = os.getenv("BOT_API_URL", "http://localhost:3000")

    logger.info(f"Downloading audio for session: {session_id}")
    errors = []

    # Try combined recording
    result = _try_combined_download(bot_api_url, session_id)
    if result:
        return result
    errors.append("combined: download failed")

    # Try fallback to individual user tracks
    try:
        logger.debug("Attempting fallback to individual user tracks")
        candidates = _get_user_tracks(bot_api_url, session_id)
        logger.debug(f"Found {len(candidates)} candidate audio files")

        for track_info in candidates:
            track_path = track_info.get("path") if isinstance(track_info, dict) else track_info
            result = _try_user_track_download(bot_api_url, track_path)
            if result:
                return result

        raise ValueError("no usable user tracks found")
    except Exception as e:
        logger.error(f"Fallback download failed: {e}")
        errors.append(f"fallback: {e}")
        joined = " | ".join(errors)
        raise RuntimeError(
            f"Failed to download audio for session {session_id}: {joined}"
        ) from e


def download_all_user_tracks(session_id: str, bot_api_url: str = None) -> list:
    """Download all user audio tracks for a session.
    
    Returns:
        List of tuples (user_name, audio_bytes, file_name)
    """
    if bot_api_url is None:
        bot_api_url = os.getenv("BOT_API_URL", "http://localhost:3000")
    
    logger.info(f"Downloading all user tracks for session: {session_id}")
    
    try:
        user_tracks = _get_user_tracks(bot_api_url, session_id)
        downloaded_tracks = []
        
        for track_info in user_tracks:
            user_name = track_info["name"]
            track_path = track_info["path"]
            
            try:
                result = _try_user_track_download(bot_api_url, track_path)
                if result:
                    audio_bytes, file_name = result
                    downloaded_tracks.append((user_name, audio_bytes, file_name))
                    logger.info(f"Downloaded track for user: {user_name}")
            except Exception as e:
                logger.warning(f"Failed to download track for {user_name}: {e}")
                continue
        
        if not downloaded_tracks:
            raise RuntimeError("Failed to download any user tracks")
        
        logger.info(f"Successfully downloaded {len(downloaded_tracks)} user tracks")
        return downloaded_tracks
        
    except Exception as e:
        logger.error(f"Failed to download user tracks: {e}")
        raise
