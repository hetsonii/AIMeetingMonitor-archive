from modules.transcription import get_transcription
from modules.summarise import summarize_transcription
from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from utils.logger import setup_logging, get_logger
from utils.cache_utils import load_cache, save_cache, write_back, write_back_error, download_audio, download_all_user_tracks
import os
import threading
import traceback


# Setup logging
setup_logging(
    level=os.getenv("LOG_LEVEL", "INFO"),
    json_format=os.getenv("LOG_FORMAT", "false").lower() == "true",
)
logger = get_logger(__name__)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if __name__ == "__main__":
    logger.info("Running main script for testing")
    transcription = get_transcription("audios/rohan___26_recording.mp3")
    print(transcription)

    summarize_transcription(transcription)


BOT_API_URL = os.getenv("BOT_API_URL", "http://localhost:3000")
BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://127.0.0.1:5000")
SERVICE_TOKEN = os.getenv("SERVICE_TOKEN")
CACHE_DIR = os.getenv("CACHE_DIR", "cache")

logger.info(
    f"Configuration loaded - BOT_API_URL: {BOT_API_URL}, BACKEND_API_URL: {BACKEND_API_URL}"
)


@app.get("/")
def read_root(response: Response):
    logger.debug("Health check endpoint called")
    response.status_code = status.HTTP_200_OK
    return {"status": "ok"}

def combine_transcripts(transcripts: list) -> str:
    """Combine multiple transcripts with speaker names and timestamps."""
    combined = []
    for speaker, segments in transcripts:
        for t in segments:
            t['speaker'] = speaker
        combined.extend(segments)
    
    combined.sort(key=lambda x: x.get('ts', 0))
    
    ret = ""
    for seg in combined:
        minute = int(seg.get('ts', 0) / 60)
        second = int(seg.get('ts', 0) % 60)
        ret += f"[{minute:02d}:{second:02d}] [{seg.get('speaker', 'Unknown')}]: {seg.get('text', '')}\n"
    return ret

def process_summary(session_id: str):
    try:
        logger.info("Attempting to download individual user tracks")
        user_tracks = download_all_user_tracks(session_id)
        
        # Process each user's audio file
        transcripts = []
        temp_files = []
        
        for user_name, audio_bytes, file_name in user_tracks:
            temp_file = f"temp_{session_id}_{user_name}.mp3"
            temp_files.append(temp_file)
            
            logger.debug(f"Writing audio to temporary file: {temp_file}")
            with open(temp_file, "wb") as f:
                f.write(audio_bytes)
            
            transcript = get_transcription(temp_file)
            transcripts.append((user_name, transcript))
        
        # Combine transcripts with speaker names
        combined_transcript = combine_transcripts(transcripts)
        
        # Clean up temp files
        for temp_file in temp_files:
            logger.debug(f"Cleaning up temporary file: {temp_file}")
            os.remove(temp_file)
        
        logger.info(f"Combined {len(transcripts)} user transcripts")
        summary = summarize_transcription(combined_transcript)
        write_back(session_id, summary, combined_transcript, None)
        logger.info(f"Successfully generated summary for session: {session_id}")
    except Exception as e:
        traceback.print_exc()
        logger.error(
            f"Failed to generate summary for session {session_id}: {e}", exc_info=True
        )
        write_back_error(session_id, str(e))


@app.get("/generate-summary/{session_id}")
def generate_summary(session_id: str, response: Response, force: bool = False):
    logger.info(f"Generate summary request for session: {session_id}, force={force}")



    # Start processing in background thread
    thread = threading.Thread(target=process_summary, daemon=True, args=(session_id,))
    thread.start()
    
    logger.info(f"Summary generation started in background for session: {session_id}")
    response.status_code = status.HTTP_200_OK
    return {"status": "processing", "session_id": session_id}


@app.get("/api/meetings/{session_id}/transcript")
def get_transcript(session_id: str, response: Response, force: bool = False):
    """Return transcript segments for a meeting (session)."""
    logger.info(f"Get transcript request for session: {session_id}, force={force}")

    try:
        cached = load_cache(session_id, "transcript") if not force else None
        if cached:
            logger.info(f"Returning cached transcript for session: {session_id}")
            response.status_code = status.HTTP_200_OK
            return cached

        # Transcript functionality removed - segments no longer generated
        logger.warning(f"Transcript endpoint called but segment generation removed for session: {session_id}")
        response.status_code = status.HTTP_501_NOT_IMPLEMENTED
        return {"error": "Transcript segment generation has been removed"}
    except Exception as e:
        logger.error(
            f"Failed to generate transcript for session {session_id}: {e}",
            exc_info=True,
        )
        response.status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
        return {"error": str(e)}
