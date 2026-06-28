"""
History and Favorites service.
Saves recipe history and favorites per user in Supabase.
"""

import logging
from typing import List, Optional
from fastapi import HTTPException

from app.utils.database import get_supabase

logger = logging.getLogger(__name__)


async def save_recipe_to_history(user_id: str, recipe: dict) -> dict:
    """Save a generated recipe to user history"""
    db = get_supabase()
    if not db:
        return {"saved": False, "reason": "Database not configured"}

    # Keep only last 50 recipes per user
    existing = db.table("recipe_history").select("id").eq("user_id", user_id).order("created_at").execute()
    if existing.data and len(existing.data) >= 50:
        oldest_id = existing.data[0]["id"]
        db.table("recipe_history").delete().eq("id", oldest_id).execute()

    result = db.table("recipe_history").insert({
        "user_id": user_id,
        "recipe_id": recipe.get("id"),
        "recipe_title": recipe.get("title"),
        "recipe_data": recipe,
        "source_type": recipe.get("source_type"),
    }).execute()

    return {"saved": True, "id": result.data[0]["id"] if result.data else None}


async def get_recipe_history(user_id: str, limit: int = 20) -> List[dict]:
    """Get user's recipe history"""
    db = get_supabase()
    if not db:
        return []

    result = (
        db.table("recipe_history")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return result.data or []


async def toggle_favorite(user_id: str, recipe_id: str, recipe_data: dict) -> dict:
    """Add or remove recipe from favorites"""
    db = get_supabase()
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")

    existing = (
        db.table("favorites")
        .select("id")
        .eq("user_id", user_id)
        .eq("recipe_id", recipe_id)
        .execute()
    )

    if existing.data:
        # Remove from favorites
        db.table("favorites").delete().eq("id", existing.data[0]["id"]).execute()
        return {"favorited": False}
    else:
        # Add to favorites
        db.table("favorites").insert({
            "user_id": user_id,
            "recipe_id": recipe_id,
            "recipe_title": recipe_data.get("title"),
            "recipe_data": recipe_data,
        }).execute()
        return {"favorited": True}


async def get_favorites(user_id: str) -> List[dict]:
    """Get user's favorite recipes"""
    db = get_supabase()
    if not db:
        return []

    result = (
        db.table("favorites")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return result.data or []
