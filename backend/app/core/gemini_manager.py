"""
Gemini API Key Rotation Manager

Handles:
- Multiple API key rotation
- Quota exhaustion detection
- Exponential backoff retries
- Per-key cooldown tracking
- Thread-safe key selection
"""

import time
import logging
import asyncio
from typing import Optional, List, Dict
from dataclasses import dataclass, field
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type
import google.generativeai as genai
from google.api_core.exceptions import ResourceExhausted, ServiceUnavailable

from app.core.config import settings

logger = logging.getLogger(__name__)


@dataclass
class ApiKeyStatus:
    """Tracks health of a single API key"""
    key: str
    request_count: int = 0
    error_count: int = 0
    cooldown_until: float = 0.0  # Unix timestamp
    last_used: float = 0.0

    @property
    def is_available(self) -> bool:
        return time.time() > self.cooldown_until

    @property
    def cooldown_remaining(self) -> float:
        remaining = self.cooldown_until - time.time()
        return max(0, remaining)


class GeminiManager:
    """
    Production-grade Gemini API manager with key rotation.
    
    Strategy:
    1. Round-robin through available keys
    2. When quota exceeded, put key on cooldown (60 min)
    3. Exponential backoff on transient errors
    4. Fallback to next available key automatically
    """

    QUOTA_COOLDOWN = 3600      # 1 hour cooldown when quota hit
    ERROR_COOLDOWN = 300       # 5 min cooldown on repeated errors
    MAX_ERRORS_BEFORE_COOLDOWN = 3

    def __init__(self):
        self._key_statuses: List[ApiKeyStatus] = []
        self._current_index = 0
        self._lock = asyncio.Lock()
        self._initialize_keys()

    def _initialize_keys(self):
        """Load API keys from settings"""
        keys = settings.gemini_api_keys
        if not keys:
            logger.warning("⚠️  No Gemini API keys configured! Add keys to .env file.")
            return

        self._key_statuses = [ApiKeyStatus(key=k) for k in keys]
        logger.info(f"✅ Gemini manager initialized with {len(keys)} API key(s)")

    @property
    def total_keys(self) -> int:
        return len(self._key_statuses)

    @property
    def available_keys_count(self) -> int:
        return sum(1 for ks in self._key_statuses if ks.is_available)

    def _get_next_available_key(self) -> Optional[ApiKeyStatus]:
        """
        Round-robin selection of the next available (non-cooldown) key.
        Returns None if all keys are on cooldown.
        """
        if not self._key_statuses:
            return None

        start_index = self._current_index
        for _ in range(len(self._key_statuses)):
            idx = self._current_index % len(self._key_statuses)
            ks = self._key_statuses[idx]
            self._current_index = (idx + 1) % len(self._key_statuses)

            if ks.is_available:
                return ks

        # All on cooldown - find the one with shortest cooldown
        logger.warning("All Gemini API keys are on cooldown!")
        return min(self._key_statuses, key=lambda ks: ks.cooldown_until)

    def _mark_quota_exceeded(self, key_status: ApiKeyStatus):
        """Put key on long cooldown when quota is exceeded"""
        key_status.cooldown_until = time.time() + self.QUOTA_COOLDOWN
        key_status.error_count += 1
        logger.warning(
            f"🚫 Gemini key ...{key_status.key[-6:]} quota exceeded. "
            f"Cooldown for {self.QUOTA_COOLDOWN // 60} minutes."
        )

    def _mark_error(self, key_status: ApiKeyStatus):
        """Track errors and apply short cooldown after threshold"""
        key_status.error_count += 1
        if key_status.error_count >= self.MAX_ERRORS_BEFORE_COOLDOWN:
            key_status.cooldown_until = time.time() + self.ERROR_COOLDOWN
            logger.warning(f"Key ...{key_status.key[-6:]} on error cooldown for {self.ERROR_COOLDOWN // 60} min")

    def _configure_key(self, key: str):
        """Configure the google-generativeai library with a specific key"""
        genai.configure(api_key=key)

    async def generate_content(self, prompt: str, image_data: Optional[bytes] = None) -> str:
        """
        Generate content with automatic key rotation and retry logic.
        
        Args:
            prompt: Text prompt for Gemini
            image_data: Optional image bytes for multimodal requests
            
        Returns:
            Generated text response
        """
        async with self._lock:
            key_status = self._get_next_available_key()

        if key_status is None:
            raise RuntimeError("No Gemini API keys available")

        # Try up to 3 different keys on failure
        attempted_keys = set()
        max_key_attempts = min(3, len(self._key_statuses))

        for attempt in range(max_key_attempts):
            if key_status.key in attempted_keys:
                # Get a different key
                async with self._lock:
                    key_status = self._get_next_available_key()
                if key_status is None or key_status.key in attempted_keys:
                    break

            attempted_keys.add(key_status.key)

            try:
                result = await self._call_gemini_with_retry(
                    key_status=key_status,
                    prompt=prompt,
                    image_data=image_data,
                )
                # Success - reset error count
                key_status.error_count = 0
                key_status.request_count += 1
                key_status.last_used = time.time()
                return result

            except ResourceExhausted:
                self._mark_quota_exceeded(key_status)
                # Try next key
                async with self._lock:
                    key_status = self._get_next_available_key()
                if key_status is None:
                    raise RuntimeError("All Gemini API quotas exhausted. Please try again later.")

            except Exception as e:
                self._mark_error(key_status)
                logger.error(f"Gemini key ...{key_status.key[-6:]} error: {e}")
                raise

        raise RuntimeError("Failed to get response from Gemini after trying all available keys")

    async def _call_gemini_with_retry(
        self,
        key_status: ApiKeyStatus,
        prompt: str,
        image_data: Optional[bytes] = None,
    ) -> str:
        """
        Call Gemini API with exponential backoff retry for transient errors.
        Uses tenacity for retry logic.
        """
        self._configure_key(key_status.key)
        model = genai.GenerativeModel(settings.GEMINI_MODEL)

        # Build content parts
        if image_data:
            import io
            from PIL import Image
            img = Image.open(io.BytesIO(image_data))
            content = [prompt, img]
        else:
            content = prompt

        # Retry with exponential backoff for transient errors
        for retry_attempt in range(4):
            try:
                # Run synchronous Gemini call in thread pool
                response = await asyncio.get_event_loop().run_in_executor(
                    None,
                    lambda: model.generate_content(content)
                )
                return response.text

            except ResourceExhausted:
                raise  # Don't retry quota errors, propagate up

            except ServiceUnavailable as e:
                if retry_attempt < 3:
                    wait_time = (2 ** retry_attempt) * 1  # 1, 2, 4 seconds
                    logger.warning(f"Gemini service unavailable, retrying in {wait_time}s...")
                    await asyncio.sleep(wait_time)
                else:
                    raise

            except Exception as e:
                if retry_attempt < 3:
                    wait_time = (2 ** retry_attempt) * 0.5
                    logger.warning(f"Gemini error attempt {retry_attempt + 1}: {e}. Retrying in {wait_time}s")
                    await asyncio.sleep(wait_time)
                else:
                    raise

        raise RuntimeError("Max retries exceeded for Gemini API call")


# Global singleton
gemini_manager = GeminiManager()
