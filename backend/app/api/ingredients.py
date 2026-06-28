"""
Ingredients API Router

Endpoints:
- POST /api/ingredients/substitute
- POST /api/ingredients/smart-fridge
- POST /api/ingredients/nutrition
"""

import json
import logging
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.services.recipe_service import get_ingredient_substitutions, get_smart_fridge_suggestions
from app.models.recipe import Language, DietaryFilter
from app.core.gemini_manager import gemini_manager
from app.utils.prompts import nutrition_prompt

logger = logging.getLogger(__name__)
router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


class SubstituteRequest(BaseModel):
    ingredient: str
    recipe_context: Optional[str] = None
    dietary_filter: DietaryFilter = DietaryFilter.NONE


class SmartFridgeRequest(BaseModel):
    ingredients: List[str]
    language: Language = Language.ENGLISH


class NutritionRequest(BaseModel):
    recipe_title: str
    ingredients: List[str]


@router.post("/substitute")
@limiter.limit("20/minute")
async def substitute_ingredient(request: Request, req: SubstituteRequest):
    """Get ingredient substitution suggestions"""
    if not req.ingredient.strip():
        raise HTTPException(status_code=400, detail="Ingredient name required")
    try:
        return await get_ingredient_substitutions(req.ingredient, req.recipe_context, req.dietary_filter)
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/smart-fridge")
@limiter.limit("10/minute")
async def smart_fridge_scan(request: Request, req: SmartFridgeRequest):
    """Suggest recipes based on available ingredients"""
    if not req.ingredients:
        raise HTTPException(status_code=400, detail="At least one ingredient required")
    if len(req.ingredients) > 30:
        raise HTTPException(status_code=400, detail="Maximum 30 ingredients")
    try:
        return await get_smart_fridge_suggestions(req.ingredients, req.language)
    except Exception as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/nutrition")
@limiter.limit("15/minute")
async def estimate_nutrition(request: Request, req: NutritionRequest):
    """Estimate nutrition for a recipe"""
    try:
        prompt = nutrition_prompt(req.recipe_title, req.ingredients)
        raw = await gemini_manager.generate_content(prompt)
        cleaned = raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
        import re
        cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
        result = json.loads(cleaned)
        return result
    except Exception as e:
        logger.error(f"Nutrition estimation error: {e}")
        raise HTTPException(status_code=503, detail="Nutrition estimation unavailable")
