"""
History API Router

Endpoints:
- GET  /api/history/          - get recipe history
- GET  /api/history/favorites - get favorites
- POST /api/history/favorite  - toggle favorite
- DELETE /api/history/{id}    - delete history item
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional

from app.core.security import get_current_user
from app.services.history_service import (
    get_recipe_history, get_favorites, toggle_favorite
)

router = APIRouter()


class FavoriteRequest(BaseModel):
    recipe_id: str
    recipe_data: dict


@router.get("/")
async def get_history(
    limit: int = 20,
    current_user: dict = Depends(get_current_user),
):
    """Get current user's recipe history"""
    return await get_recipe_history(current_user["user_id"], limit=limit)


@router.get("/favorites")
async def get_user_favorites(current_user: dict = Depends(get_current_user)):
    """Get current user's favorite recipes"""
    return await get_favorites(current_user["user_id"])


@router.post("/favorite")
async def toggle_user_favorite(
    req: FavoriteRequest,
    current_user: dict = Depends(get_current_user),
):
    """Add or remove a recipe from favorites"""
    return await toggle_favorite(
        user_id=current_user["user_id"],
        recipe_id=req.recipe_id,
        recipe_data=req.recipe_data,
    )
