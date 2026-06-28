"""
In-Memory Cache Manager (Redis-free)

Uses cachetools TTLCache for recipe caching.
Reduces Gemini API calls for repeated requests.
"""

import hashlib
import json
import logging
from typing import Optional, Any
from cachetools import TTLCache
import threading

from app.core.config import settings

logger = logging.getLogger(__name__)


class CacheManager:
    """
    Thread-safe in-memory TTL cache.
    
    Caches:
    - Recipe generations (keyed by prompt hash)
    - YouTube transcript extractions
    - Ingredient substitutions
    
    Note: Cache is cleared on server restart.
    For persistent caching in production, upgrade to Redis.
    """

    def __init__(self, max_size: int = 500, ttl: int = None):
        self._ttl = ttl or settings.CACHE_TTL
        self._cache: TTLCache = TTLCache(maxsize=max_size, ttl=self._ttl)
        self._lock = threading.Lock()
        self._hits = 0
        self._misses = 0

    def _make_key(self, *args, **kwargs) -> str:
        """Create a consistent cache key from arguments"""
        key_data = json.dumps({"args": args, "kwargs": kwargs}, sort_keys=True, default=str)
        return hashlib.sha256(key_data.encode()).hexdigest()[:32]

    def get(self, key: str) -> Optional[Any]:
        """Get value from cache"""
        with self._lock:
            value = self._cache.get(key)
            if value is not None:
                self._hits += 1
                logger.debug(f"Cache HIT for key: {key[:8]}...")
            else:
                self._misses += 1
                logger.debug(f"Cache MISS for key: {key[:8]}...")
            return value

    def set(self, key: str, value: Any) -> None:
        """Store value in cache"""
        with self._lock:
            self._cache[key] = value
            logger.debug(f"Cache SET for key: {key[:8]}...")

    def delete(self, key: str) -> None:
        """Remove a key from cache"""
        with self._lock:
            self._cache.pop(key, None)

    def clear(self) -> None:
        """Clear all cache entries"""
        with self._lock:
            self._cache.clear()

    def make_recipe_key(self, input_type: str, content: str, language: str = "en") -> str:
        """Consistent key for recipe generation requests"""
        return self._make_key(input_type=input_type, content=content[:200], language=language)

    def make_transcript_key(self, video_url: str) -> str:
        """Consistent key for YouTube transcript cache"""
        return self._make_key(video_url=video_url)

    @property
    def stats(self) -> dict:
        return {
            "hits": self._hits,
            "misses": self._misses,
            "size": len(self._cache),
            "max_size": self._cache.maxsize,
            "hit_rate": round(self._hits / max(1, self._hits + self._misses) * 100, 2),
        }


# Global cache instance
cache_manager = CacheManager()
