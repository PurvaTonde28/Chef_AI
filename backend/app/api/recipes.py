"""
Recipes API Router

Endpoints:
- POST /api/recipes/by-name
- POST /api/recipes/by-ingredients
- POST /api/recipes/by-youtube
- POST /api/recipes/by-image
- POST /api/recipes/by-search
- POST /api/recipes/scale
- GET  /api/recipes/cache-stats
"""

import logging
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.models.recipe import (
    RecipeResponse, RecipeByNameRequest, RecipeByIngredientsRequest,
    RecipeByYouTubeRequest, RecipeByVideoSearchRequest,
    Language, DietaryFilter, ScaleServingsRequest,
)
from app.services.recipe_service import (
    generate_recipe_by_name, generate_recipe_by_ingredients,
    generate_recipe_by_youtube, generate_recipe_by_video_search,
    generate_recipe_by_image, get_ingredient_substitutions,
    get_smart_fridge_suggestions,
)
from app.core.security import get_optional_user
from app.core.cache import cache_manager
from app.services.history_service import save_recipe_to_history

logger = logging.getLogger(__name__)
router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


@router.post("/by-name", response_model=RecipeResponse)
@limiter.limit("10/minute")
async def recipe_by_name(
    request: Request,
    req: RecipeByNameRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Generate a recipe by name"""
    try:
        recipe = await generate_recipe_by_name(req)
        # Save to history if user is authenticated
        if current_user:
            await save_recipe_to_history(current_user["user_id"], recipe.model_dump())
        return recipe
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/by-ingredients", response_model=RecipeResponse)
@limiter.limit("10/minute")
async def recipe_by_ingredients(
    request: Request,
    req: RecipeByIngredientsRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Generate a recipe from available ingredients"""
    try:
        recipe = await generate_recipe_by_ingredients(req)
        if current_user:
            await save_recipe_to_history(current_user["user_id"], recipe.model_dump())
        return recipe
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/by-youtube", response_model=RecipeResponse)
@limiter.limit("5/minute")
async def recipe_by_youtube(
    request: Request,
    req: RecipeByYouTubeRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Generate a recipe by extracting from a YouTube cooking video"""
    try:
        recipe = await generate_recipe_by_youtube(req)
        if current_user:
            await save_recipe_to_history(current_user["user_id"], recipe.model_dump())
        return recipe
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/by-search", response_model=RecipeResponse)
@limiter.limit("10/minute")
async def recipe_by_search(
    request: Request,
    req: RecipeByVideoSearchRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Generate a recipe from a search query"""
    try:
        recipe = await generate_recipe_by_video_search(req)
        if current_user:
            await save_recipe_to_history(current_user["user_id"], recipe.model_dump())
        return recipe
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/by-image", response_model=RecipeResponse)
@limiter.limit("5/minute")
async def recipe_by_image(
    request: Request,
    image: UploadFile = File(...),
    servings: int = Form(default=4),
    language: Language = Form(default=Language.ENGLISH),
    dietary_filter: DietaryFilter = Form(default=DietaryFilter.NONE),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """Generate a recipe from a food image (multimodal Gemini)"""
    # Validate image type
    if image.content_type not in ["image/jpeg", "image/png", "image/webp", "image/gif"]:
        raise HTTPException(status_code=400, detail="Image must be JPEG, PNG, WebP, or GIF")

    # Validate image size (max 10MB)
    image_data = await image.read()
    if len(image_data) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image too large. Maximum 10MB allowed.")

    try:
        recipe = await generate_recipe_by_image(
            image_data=image_data,
            servings=servings,
            language=language,
            dietary_filter=dietary_filter,
        )
        if current_user:
            await save_recipe_to_history(current_user["user_id"], recipe.model_dump())
        return recipe
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/substitutions")
@limiter.limit("20/minute")
async def get_substitutions(
    request: Request,
    ingredient: str,
    recipe_context: Optional[str] = None,
    dietary_filter: DietaryFilter = DietaryFilter.NONE,
):
    """Get ingredient substitution suggestions"""
    try:
        result = await get_ingredient_substitutions(ingredient, recipe_context, dietary_filter)
        return result
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/smart-fridge")
@limiter.limit("10/minute")
async def smart_fridge(
    request: Request,
    ingredients: List[str],
    language: Language = Language.ENGLISH,
):
    """Suggest dishes based on available fridge ingredients"""
    if not ingredients:
        raise HTTPException(status_code=400, detail="Provide at least one ingredient")
    try:
        result = await get_smart_fridge_suggestions(ingredients, language)
        return result
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.get("/cache-stats")
async def cache_stats():
    """Get cache statistics (useful for monitoring)"""
    return cache_manager.stats
