"""
YouTube utility - transcript extraction + video title fallback.

Flow:
1. Try to extract transcript text from the video
2. If transcript fails, fetch video title via YouTube oEmbed (free, no API key)
3. Return both so recipe_service can decide which to use
"""

import re
import logging
import requests
from typing import Optional, Tuple
from youtube_transcript_api import YouTubeTranscriptApi, NoTranscriptFound, TranscriptsDisabled

logger = logging.getLogger(__name__)


def extract_video_id(url: str) -> Optional[str]:
    """Extract YouTube video ID from any URL format"""
    patterns = [
        r"(?:v=|youtu\.be/|embed/|shorts/)([a-zA-Z0-9_-]{11})",
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def get_video_title(url: str) -> Optional[str]:
    """
    Fetch YouTube video title via oEmbed API.
    Free, no API key needed, always works.
    """
    try:
        oembed_url = f"https://www.youtube.com/oembed?url={url}&format=json"
        resp = requests.get(oembed_url, timeout=8)
        if resp.status_code == 200:
            data = resp.json()
            title = data.get("title", "").strip()
            if title:
                logger.info(f"Got video title via oEmbed: '{title}'")
                return title
    except Exception as e:
        logger.warning(f"oEmbed title fetch failed: {e}")
    return None


def get_youtube_transcript(url: str, max_chars: int = 8000) -> Optional[str]:
    """
    Try to get transcript. Returns text or None.
    Tries multiple languages before giving up.
    """
    video_id = extract_video_id(url)
    if not video_id:
        logger.warning(f"Could not extract video ID from: {url}")
        return None

    try:
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)

        transcript = None
        # Priority: manual English → auto English → any manual → any auto → first available
        try:
            transcript = transcript_list.find_manually_created_transcript(["en", "en-US", "en-GB"])
        except Exception:
            pass

        if not transcript:
            try:
                transcript = transcript_list.find_generated_transcript(["en", "en-US"])
            except Exception:
                pass

        if not transcript:
            try:
                # Get any transcript, translate to English if possible
                for t in transcript_list:
                    try:
                        transcript = t.translate("en")
                        break
                    except Exception:
                        transcript = t
                        break
            except Exception:
                pass

        if not transcript:
            logger.warning(f"No usable transcript for video {video_id}")
            return None

        entries = transcript.fetch()
        full_text = " ".join(entry["text"] for entry in entries)

        if len(full_text) > max_chars:
            full_text = full_text[:max_chars] + "..."

        logger.info(f"Transcript extracted for {video_id} ({len(full_text)} chars)")
        return full_text

    except TranscriptsDisabled:
        logger.warning(f"Transcripts disabled for video {video_id}")
    except NoTranscriptFound:
        logger.warning(f"No transcript found for video {video_id}")
    except Exception as e:
        logger.error(f"Transcript error for {video_id}: {e}")

    return None


def get_youtube_info(url: str) -> Tuple[Optional[str], Optional[str]]:
    """
    Returns (transcript_text, video_title).
    At least one of them should be non-None for a valid YouTube URL.
    """
    transcript = get_youtube_transcript(url)
    title = get_video_title(url)
    return transcript, title
