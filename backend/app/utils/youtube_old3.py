"""
YouTube transcript extraction utility.
Extracts transcript text from YouTube cooking videos for Gemini processing.
"""

import re
import logging
from typing import Optional
from youtube_transcript_api import YouTubeTranscriptApi, NoTranscriptFound, TranscriptsDisabled

logger = logging.getLogger(__name__)


def extract_video_id(url: str) -> Optional[str]:
    """
    Extract YouTube video ID from various URL formats.

    Supports:
    - https://www.youtube.com/watch?v=VIDEO_ID
    - https://youtu.be/VIDEO_ID
    - https://www.youtube.com/embed/VIDEO_ID
    - https://youtube.com/shorts/VIDEO_ID
    """
    patterns = [
        r"(?:v=|youtu\.be/|embed/|shorts/)([a-zA-Z0-9_-]{11})",
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def get_youtube_transcript(url: str, max_chars: int = 8000) -> Optional[str]:
    """
    Get transcript text from a YouTube video URL.

    Args:
        url: YouTube video URL
        max_chars: Maximum characters to return (avoid Gemini token limits)

    Returns:
        Transcript text or None if unavailable
    """
    video_id = extract_video_id(url)
    if not video_id:
        logger.warning(f"Could not extract video ID from URL: {url}")
        return None

    try:
        # Try to get English transcript first, then any available language
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)

        transcript = None
        # Prefer English
        try:
            transcript = transcript_list.find_transcript(["en", "en-US", "en-GB"])
        except Exception:
            # Fallback: get any transcript and translate
            try:
                available = transcript_list.find_generated_transcript(["en", "hi", "mr"])
                transcript = available
            except Exception:
                # Get first available
                for t in transcript_list:
                    transcript = t
                    break

        if not transcript:
            logger.warning(f"No transcript found for video {video_id}")
            return None

        # Fetch and join transcript text
        entries = transcript.fetch()
        full_text = " ".join(entry["text"] for entry in entries)

        # Truncate to max_chars to avoid Gemini context limits
        if len(full_text) > max_chars:
            full_text = full_text[:max_chars] + "..."
            logger.info(f"Transcript truncated to {max_chars} chars for video {video_id}")

        logger.info(f"✅ Transcript extracted for video {video_id} ({len(full_text)} chars)")
        return full_text

    except TranscriptsDisabled:
        logger.warning(f"Transcripts disabled for video {video_id}")
        return None
    except NoTranscriptFound:
        logger.warning(f"No transcript found for video {video_id}")
        return None
    except Exception as e:
        logger.error(f"Error extracting transcript for {video_id}: {e}")
        return None
