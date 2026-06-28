"""
Supabase database client wrapper.
Provides async-friendly access to Supabase tables.
"""

import logging
from typing import Optional
from supabase import create_client, Client
from app.core.config import settings

logger = logging.getLogger(__name__)

_client: Optional[Client] = None


def get_supabase() -> Client:
    """
    Get or create Supabase client (singleton pattern).
    Uses service role key for backend operations.
    """
    global _client
    if _client is None:
        if not settings.SUPABASE_URL or settings.SUPABASE_URL.startswith("https://your"):
            logger.warning("⚠️  Supabase not configured. Auth/history features will be disabled.")
            return None
        try:
            _client = create_client(
                settings.SUPABASE_URL,
                settings.SUPABASE_SERVICE_KEY or settings.SUPABASE_KEY,
            )
            logger.info("✅ Supabase client initialized")
        except Exception as e:
            logger.error(f"Failed to initialize Supabase: {e}")
            return None
    return _client
