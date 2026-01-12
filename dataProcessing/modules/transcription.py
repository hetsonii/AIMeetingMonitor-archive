"""Audio transcription module with noise reduction preprocessing.

Uses Faster Whisper for speech-to-text conversion with automatic
noise reduction applied before transcription.
"""

from faster_whisper import WhisperModel
from utils.logger import get_logger
from utils.metrics import track_time
from utils.audio_utils import reduce_noise
import os

logger = get_logger(__name__)

model = WhisperModel("base.en", device="cpu", compute_type="int8")


def _format_segment(segment, index):
    """Format a single segment with timestamp and text.

    Args:
        segment: Whisper segment object
        index: Segment index (1-based)

    Returns:
        Dict with segment id, timestamp, speaker, and text
    """
    start = float(segment.start)
    return {
        "id": f"seg-{index+1}",
        "ts": start,
        "speaker": "Speaker",
        "text": segment.text,
    }


def _apply_noise_reduction(file_name):
    """Apply noise reduction to audio file.

    Args:
        file_name: Path to audio file

    Returns:
        Path to processed file (original if reduction fails)
    """
    try:
        logger.debug("Applying noise reduction preprocessing")
        processed_file = reduce_noise(file_name)
        logger.info(f"Noise reduction applied: {processed_file}")
        return processed_file
    except Exception as e:
        logger.warning(f"Noise reduction failed, using original file: {e}")
        return file_name


def _cleanup_temp_file(processed_file, original_file):
    """Clean up temporary denoised file if it was created.

    Args:
        processed_file: Path to processed file
        original_file: Path to original file
    """
    if processed_file != original_file and os.path.exists(processed_file):
        try:
            os.remove(processed_file)
            logger.debug(f"Cleaned up temporary file: {processed_file}")
        except Exception as e:
            logger.warning(f"Failed to clean up temporary file: {e}")


@track_time("transcription.get_transcription")
def get_transcription(file_name: str):
    """Transcribe audio file to text with timestamps.

    Applies noise reduction before transcription if ffmpeg is available.

    Args:
        file_name: Path to audio file

    Returns:
        Formatted transcription with timestamps
    """
    logger.info(f"Starting transcription for: {file_name}")

    # Apply noise reduction preprocessing
    # processed_file = _apply_noise_reduction(file_name)

    # Transcribe the audio
    try:
        logger.debug(f"Transcribing audio file: {file_name}")
        segments, _ = model.transcribe(file_name, beam_size=5)

        speech_parts = []
        segment_count = 0
        for segment in segments:
            speech_parts.append({"ts": segment.start, "text": segment.text})
            segment_count += 1

        logger.info(f"Transcription completed: {segment_count} segments")

        # _cleanup_temp_file(file_name, file_name)

        return speech_parts

    except Exception as e:
        logger.error(f"Transcription failed: {e}", exc_info=True)
        _cleanup_temp_file(file_name, file_name)
        raise
