"""Audio processing utilities for the dataProcessing module.

Provides noise reduction for audio preprocessing before transcription.
"""

import os
import subprocess
from typing import Optional
from pathlib import Path
import logging

logger = logging.getLogger(__name__)

NOISE_REDUCTION_DB = 10.0
FFMPEG_TIMEOUT = 600


class AudioProcessingError(Exception):
    """Custom exception for audio processing errors."""

    pass


def check_ffmpeg_available() -> bool:
    """Check if ffmpeg is available on the system.

    Returns:
        True if ffmpeg is available, False otherwise
    """
    try:
        result = subprocess.run(
            ["ffmpeg", "-version"],
            capture_output=True,
            timeout=5,
        )
        return result.returncode == 0
    except (subprocess.TimeoutExpired, FileNotFoundError):
        logger.debug("ffmpeg not available on system")
        return False


def reduce_noise(
    input_path: str,
    noise_reduction_db: float = NOISE_REDUCTION_DB,
    output_path: Optional[str] = None,
) -> str:
    """Apply noise reduction to audio using ffmpeg.

    Args:
        input_path: Path to input audio file
        noise_reduction_db: Amount of noise reduction in dB (default: 10.0)
        output_path: Optional output path (auto-generated if not provided)

    Returns:
        Path to the noise-reduced audio file

    Raises:
        AudioProcessingError: If noise reduction fails
    """
    if not check_ffmpeg_available():
        logger.warning("ffmpeg not available. Skipping noise reduction.")
        return input_path

    if not os.path.exists(input_path):
        raise AudioProcessingError(f"Input file does not exist: {input_path}")

    # Generate output path if not provided
    if output_path is None:
        input_path_obj = Path(input_path)
        output_path = f"{input_path_obj.stem}_denoised{input_path_obj.suffix}"

    try:
        # Use highpass and lowpass filters for basic noise reduction
        cmd = [
            "ffmpeg",
            "-i",
            input_path,
            "-af",
            f"highpass=f=200,lowpass=f=3000,afftdn=nr={noise_reduction_db}",
            "-y",
            output_path,
        ]

        logger.info(f"Reducing noise: {input_path} -> {output_path}")

        result = subprocess.run(
            cmd,
            capture_output=True,
            timeout=FFMPEG_TIMEOUT,
        )

        if result.returncode != 0:
            error_msg = result.stderr.decode("utf-8", errors="ignore")
            logger.error(f"Noise reduction failed: {error_msg[:500]}")
            raise AudioProcessingError(f"Noise reduction failed: {error_msg[:500]}")

        logger.info(f"Noise reduction successful: {output_path}")
        return output_path

    except subprocess.TimeoutExpired:
        logger.error("Noise reduction timed out after 5 minutes")
        raise AudioProcessingError("Noise reduction timed out after 5 minutes")
    except Exception as e:
        logger.error(f"Noise reduction failed: {str(e)}")
        raise AudioProcessingError(f"Noise reduction failed: {str(e)}")
