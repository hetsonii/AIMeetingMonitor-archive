"""Meeting summarization module using Google Gemini AI.

Generates structured summaries with action items, decisions, risks,
follow-ups, and key notes from meeting transcriptions.
"""

from google import genai
from google.genai import types
from dotenv import load_dotenv
from pydantic import BaseModel, Field
from typing import Literal, Optional
from tenacity import retry, stop_after_attempt, wait_fixed, retry_if_exception_type
from utils.logger import get_logger
from utils.metrics import track_time
import os

logger = get_logger(__name__)

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

# Constants
RETRY_ATTEMPTS = 4
RETRY_WAIT_SECONDS = 60
MAX_CHUNK_SIZE = 30000  # Characters per chunk (conservative limit)
MODELS = ["gemini-2.5-flash", "gemini-2.5-pro"]  # Fallback order


class ActionItem(BaseModel):
    description: str = Field(description="What needs to be done.")
    deadline: Optional[str] = Field(
        default=None,
        description="Deadline in ISO-8601, if mentioned.",
    )
    assignee: Optional[str] = Field(
        default=None,
        description="Owner responsible for the action.",
    )
    priority: Optional[str] = Field(
        default=None,
        description="Relative priority label if stated.",
    )


class Decision(BaseModel):
    description: str = Field(description="The decision that was made.")
    context: Optional[str] = Field(
        default=None, description="Supporting context or rationale."
    )
    stakeholders: Optional[list[str]] = Field(
        default=None,
        description="People or teams impacted / involved.",
    )
    impact: Optional[str] = Field(
        default=None, description="Expected impact of the decision."
    )


class Risk(BaseModel):
    description: str = Field(description="Risk or concern raised.")
    severity: Optional[str] = Field(
        default=None, description="Severity label if provided."
    )
    mitigation: Optional[str] = Field(
        default=None, description="Mitigation or next step."
    )


class FollowUp(BaseModel):
    description: str = Field(description="Follow-up or next step mentioned.")
    owner: Optional[str] = Field(default=None, description="Owner of the follow-up.")
    context: Optional[str] = Field(
        default=None, description="Extra context if available."
    )


class KeyNote(BaseModel):
    description: str = Field(description="Key note or highlight from the meeting.")
    category: Optional[str] = Field(default=None, description="Category if mentioned.")


class Reference(BaseModel):
    description: str = Field(description="Referenced resource (site, doc, book, etc.).")
    url: Optional[str] = Field(default=None, description="URL if explicitly mentioned.")
    category: Optional[str] = Field(default=None, description="Type of reference.")


class AIResponse(BaseModel):
    summary: str = Field(description="A concise summary (~200 words) of the meeting.")
    sentiment: Literal["positive", "negative", "neutral"] = Field(
        description="Overall sentiment of the meeting."
    )
    sentiment_score: float = Field(
        ge=0.0, le=1.0, description="Sentiment confidence between 0 and 1."
    )
    action_items: list[ActionItem] = Field(
        default_factory=list, description="Action items."
    )
    decisions: list[Decision] = Field(
        default_factory=list, description="Decisions made."
    )
    risks: list[Risk] = Field(default_factory=list, description="Risks or concerns.")
    follow_ups: list[FollowUp] = Field(default_factory=list, description="Follow-ups.")
    key_notes: list[KeyNote] = Field(
        default_factory=list, description="Key notes or highlights."
    )
    references: list[Reference] = Field(
        default_factory=list, description="References mentioned."
    )


def _log_retry_attempt(retry_state):
    """Log retry attempt with error details."""
    logger.warning(
        f"Summarization attempt {retry_state.attempt_number} failed, "
        f"retrying in {RETRY_WAIT_SECONDS} seconds... "
        f"Error: {retry_state.outcome.exception()}"
    )


def _build_system_instruction(total_chunks: int):
    """Build the system instruction for Gemini."""
    base_instruction = (
        "You are a professional PM executive assistant. "
    )
    
    if total_chunks > 1:
        base_instruction += (
            f"I will provide you with {total_chunks} chunks of a meeting transcript. "
            f"For chunks 1 through {total_chunks - 1}, simply respond with 'yes' to acknowledge receipt. "
            f"For the final chunk {total_chunks}, analyze ALL the chunks together as one continuous meeting "
            "and provide the complete analysis. "
        )
    
    base_instruction += (
        "Based strictly on the transcript, produce a concise, "
        "factual summary (80-120 words), aiming for 3 short sentences "
        "covering context, key discussion, outcome. "
        "Return JSON with keys: summary, sentiment, sentiment_score, "
        "action_items[], decisions[], risks[], follow_ups[], key_notes[], "
        "references[]. "
        "If a section has no content, return an empty array "
        "(never fabricate placeholders). "
        "For action_items: prefer explicit owners; if unknown, "
        "set assignee:'Unassigned'. "
        "deadline MUST be ISO-8601 (YYYY-MM-DD or full datetime) "
        "ONLY if a specific date/time was clearly stated; "
        "if it is relative/ambiguous/not present, set deadline:null "
        "(do not guess or infer). "
        "Decisions must be concrete outcomes, not ideas; omit if unsure. "
        "References should capture any websites/links, documents, books, "
        "media, places explicitly mentioned; never invent URLs. "
        "If no explicit link, leave url null. "
        "Use concise phrases lifted from the transcript; "
        "never add facts or names not present. "
        "sentiment_score must be 0.0-1.0."
    )
    
    return base_instruction


def _chunk_transcription(transcription: str, max_size: int = MAX_CHUNK_SIZE) -> list:
    """Split transcription into chunks by lines to avoid context length errors.
    
    Args:
        transcription: The full transcription text
        max_size: Maximum characters per chunk
        
    Returns:
        List of transcription chunks
    """
    if len(transcription) <= max_size:
        return [transcription]
    
    lines = transcription.split('\n')
    chunks = []
    current_chunk = []
    current_size = 0
    
    for line in lines:
        line_size = len(line) + 1  # +1 for newline
        
        if current_size + line_size > max_size and current_chunk:
            # Save current chunk and start new one
            chunks.append('\n'.join(current_chunk))
            current_chunk = [line]
            current_size = line_size
        else:
            current_chunk.append(line)
            current_size += line_size
    
    # Add remaining chunk
    if current_chunk:
        chunks.append('\n'.join(current_chunk))
    
    logger.info(f"Split transcription into {len(chunks)} chunks")
    return chunks


@track_time("summarization.summarize_transcription")
def summarize_transcription(transcription: str):
    """Generate structured summary from meeting transcription.

    Automatically retries with round-robin model fallback on 500 errors.
    Handles long transcriptions by splitting into chunks.

    Args:
        transcription: Meeting transcription text

    Returns:
        Dictionary containing summary, sentiment, action items, etc.

    Raises:
        Exception: If all retry attempts fail
    """
    logger.info("Starting transcription summarization")
    logger.debug(f"Transcription length: {len(transcription)} characters")

    last_error = None
    
    for attempt in range(RETRY_ATTEMPTS):
        model = MODELS[attempt % len(MODELS)]
        
        try:
            logger.info(f"Attempt {attempt + 1}/{RETRY_ATTEMPTS} with model: {model}")
            result = _summarize_with_model(transcription, model)
            
            logger.info(
                f"Summarization completed with {model}: "
                f"{len(result.get('action_items', []))} action items, "
                f"{len(result.get('decisions', []))} decisions, "
                f"sentiment: {result.get('sentiment')}"
            )
            
            return result
            
        except Exception as e:
            error_str = str(e)
            last_error = e
            
            # Check if it's a 500 error
            if "500" in error_str or "Internal" in error_str:
                logger.warning(
                    f"Attempt {attempt + 1}/{RETRY_ATTEMPTS} with {model} returned 500 error"
                )
                if attempt + 1 < RETRY_ATTEMPTS:
                    logger.info(f"Retrying in {RETRY_WAIT_SECONDS} seconds with next model...")
                    import time
                    time.sleep(RETRY_WAIT_SECONDS)
                continue
            
            # For non-500 errors, raise immediately
            logger.error(f"Summarization failed with {model}: {e}", exc_info=True)
            raise
    
    # All retry attempts failed with 500 errors
    logger.error(f"All {RETRY_ATTEMPTS} attempts failed. Last error: {last_error}")
    raise last_error


def _summarize_with_model(transcription: str, model: str) -> dict:
    """Perform summarization with a specific model.
    
    Args:
        transcription: Meeting transcription text
        model: Model name to use
        
    Returns:
        Dictionary containing summary and extracted information
    """
    # Split into chunks if needed
    chunks = _chunk_transcription(transcription)
    total_chunks = len(chunks)
    
    # Start a chat session
    chat = client.chats.create(
        model=model,
        config=types.GenerateContentConfig(
            system_instruction=_build_system_instruction(total_chunks),
            response_mime_type="application/json" if total_chunks == 1 else "text/plain",
            response_json_schema=AIResponse.model_json_schema() if total_chunks == 1 else None,
        ),
    )
    
    # Send chunks sequentially
    for i, chunk in enumerate(chunks, 1):
        is_last_chunk = (i == total_chunks)
        
        logger.info(f"Sending chunk {i}/{total_chunks} ({len(chunk)} chars)")
        
        # Update config for last chunk to get JSON response
        if is_last_chunk and total_chunks > 1:
            # For the last chunk, we need JSON response
            chunk_message = f"Chunk {i}/{total_chunks} (FINAL - provide complete analysis):\n\n{chunk}"
        else:
            chunk_message = f"Chunk {i}/{total_chunks}:\n\n{chunk}"
        
        response = chat.send_message(chunk_message)
        response_text = response.text.strip()
        
        # Validate response for intermediate chunks
        if not is_last_chunk:
            if response_text.lower() not in ["yes", "acknowledged", "ok", "received"]:
                logger.warning(f"Unexpected response for chunk {i}: {response_text}")
            else:
                logger.info(f"Chunk {i} acknowledged")
        else:
            # Parse final response
            logger.info("Parsing final response")
            result = _parse_final_response(response_text)
    
    return result


def _parse_final_response(response_text: str) -> dict:
    """Parse the final AI response as JSON.
    
    Attempts to parse directly first, then extracts JSON from text if needed.
    
    Args:
        response_text: The response text from the AI
        
    Returns:
        Parsed response as dictionary
        
    Raises:
        ValueError: If JSON cannot be parsed or extracted
    """
    import json
    import re
    
    # Try direct parsing first
    try:
        ai_response = AIResponse.model_validate_json(response_text)
        return ai_response.model_dump()
    except Exception as parse_error:
        logger.warning(f"Failed to parse response as structured JSON: {parse_error}")
    
    # Try to extract JSON from response
    json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
    if not json_match:
        raise ValueError(f"Could not extract valid JSON from response: {response_text[:500]}")
    
    json_str = json_match.group(0)
    ai_response = AIResponse.model_validate_json(json_str)
    return ai_response.model_dump()
