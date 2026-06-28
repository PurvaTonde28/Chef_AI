"""
Recipe Generation Service

Orchestrates all recipe generation flows:
- By recipe name
- By ingredients
- By YouTube URL (transcript extraction)
- By food image
- By video search query

All flows go through Gemini with caching and error handling.
"""

import json
import uuid
import logging
from typing import Optional

from app.core.gemini_manager import gemini_manager
from app.core.cache import cache_manager
from app.models.recipe import (
    RecipeResponse, RecipeByNameRequest, RecipeByIngredientsRequest,
    RecipeByYouTubeRequest, RecipeByVideoSearchRequest,
    Language, DietaryFilter, RecipeInputType,
    Ingredient, CookingStep, NutritionInfo, SubstitutionInfo,
)
from app.utils.prompts import (
    recipe_by_name_prompt, recipe_by_ingredients_prompt,
    recipe_by_transcript_prompt, recipe_by_video_search_prompt,
    recipe_from_image_prompt, substitution_prompt, smart_fridge_prompt,
)
from app.utils.youtube import get_youtube_transcript

logger = logging.getLogger(__name__)


def _parse_recipe_json(raw: str, source_type: RecipeInputType, language: Language) -> RecipeResponse:
    """
    Parse Gemini JSON response into a RecipeResponse model.
    Handles common JSON issues (trailing commas, markdown fences).
    """
    # Strip markdown code fences if present
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.split("\n")
        cleaned = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])
    cleaned = cleaned.strip()

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError as e:
        # Try to fix common issues: trailing commas
        import re
        cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError:
            logger.error(f"Failed to parse Gemini response as JSON: {e}\nRaw: {raw[:500]}")
            raise ValueError(f"Gemini returned invalid JSON: {e}")

    # Build ingredient objects
    ingredients = []
    for ing in data.get("ingredients", []):
        if isinstance(ing, dict):
            ingredients.append(Ingredient(
                name=ing.get("name", "Unknown"),
                amount=str(ing.get("amount", "")),
                unit=ing.get("unit"),
                notes=ing.get("notes"),
            ))

    # Build step objects
    steps = []
    for i, step in enumerate(data.get("steps", []), 1):
        if isinstance(step, dict):
            steps.append(CookingStep(
                step_number=step.get("step_number", i),
                instruction=step.get("instruction", ""),
                duration_minutes=step.get("duration_minutes"),
                tips=step.get("tips"),
            ))

    # Build nutrition object
    nutrition = None
    if "nutrition" in data and data["nutrition"]:
        n = data["nutrition"]
        nutrition = NutritionInfo(
            calories=n.get("calories"),
            protein_g=n.get("protein_g"),
            carbs_g=n.get("carbs_g"),
            fat_g=n.get("fat_g"),
            fiber_g=n.get("fiber_g"),
            per_serving=n.get("per_serving", True),
        )

    # Build substitutions
    substitutions = []
    for sub in data.get("substitutions", []):
        if isinstance(sub, dict):
            substitutions.append(SubstitutionInfo(
                ingredient=sub.get("ingredient", ""),
                substitutes=sub.get("substitutes", []),
                notes=sub.get("notes", ""),
            ))

    prep = data.get("prep_time_minutes", 15)
    cook = data.get("cook_time_minutes", 30)

    return RecipeResponse(
        id=str(uuid.uuid4()),
        title=data.get("title", "Recipe"),
        description=data.get("description", ""),
        cuisine_type=data.get("cuisine_type"),
        difficulty=data.get("difficulty", "Medium"),
        prep_time_minutes=prep,
        cook_time_minutes=cook,
        total_time_minutes=data.get("total_time_minutes", prep + cook),
        servings=data.get("servings", 4),
        ingredients=ingredients,
        steps=steps,
        nutrition=nutrition,
        substitutions=substitutions if substitutions else None,
        tips=data.get("tips", []),
        language=language,
        source_type=source_type,
        tags=data.get("tags", []),
        is_beginner_friendly=data.get("is_beginner_friendly", False),
    )


async def generate_recipe_by_name(req: RecipeByNameRequest) -> RecipeResponse:
    """Generate recipe from recipe name"""
    cache_key = cache_manager.make_recipe_key("name", req.recipe_name, req.language)
    cached = cache_manager.get(cache_key)
    if cached:
        logger.info(f"Cache hit for recipe: {req.recipe_name}")
        return RecipeResponse(**cached)

    prompt = recipe_by_name_prompt(
        recipe_name=req.recipe_name,
        servings=req.servings,
        language=req.language,
        dietary_filter=req.dietary_filter,
        simplify=req.simplify_for_beginner,
    )

    raw = await gemini_manager.generate_content(prompt)
    recipe = _parse_recipe_json(raw, RecipeInputType.RECIPE_NAME, req.language)
    recipe.servings = req.servings

    cache_manager.set(cache_key, recipe.model_dump())
    return recipe


async def generate_recipe_by_ingredients(req: RecipeByIngredientsRequest) -> RecipeResponse:
    """Generate recipe from available ingredients"""
    ingredients_str = ",".join(sorted(req.ingredients))
    cache_key = cache_manager.make_recipe_key("ingredients", ingredients_str, req.language)
    cached = cache_manager.get(cache_key)
    if cached:
        return RecipeResponse(**cached)

    prompt = recipe_by_ingredients_prompt(
        ingredients=req.ingredients,
        servings=req.servings,
        language=req.language,
        dietary_filter=req.dietary_filter,
        simplify=req.simplify_for_beginner,
    )

    raw = await gemini_manager.generate_content(prompt)
    recipe = _parse_recipe_json(raw, RecipeInputType.INGREDIENTS, req.language)

    cache_manager.set(cache_key, recipe.model_dump())
    return recipe


async def generate_recipe_by_youtube(req: RecipeByYouTubeRequest) -> RecipeResponse:
    """Generate recipe from YouTube video URL via transcript extraction"""
    cache_key = cache_manager.make_transcript_key(req.youtube_url)
    cached = cache_manager.get(cache_key)
    if cached:
        return RecipeResponse(**cached)

    # Extract transcript
    transcript = get_youtube_transcript(req.youtube_url)
    if not transcript:
        # Fall back to using the URL as a search query
        logger.warning(f"No transcript found for {req.youtube_url}, falling back to URL-based generation")
        prompt = recipe_by_video_search_prompt(
            search_query=f"recipe from YouTube video: {req.youtube_url}",
            servings=req.servings,
            language=req.language,
            dietary_filter=req.dietary_filter,
        )
    else:
        prompt = recipe_by_transcript_prompt(
            transcript=transcript,
            servings=req.servings,
            language=req.language,
            dietary_filter=req.dietary_filter,
        )

    raw = await gemini_manager.generate_content(prompt)
    recipe = _parse_recipe_json(raw, RecipeInputType.YOUTUBE_URL, req.language)

    cache_manager.set(cache_key, recipe.model_dump())
    return recipe


async def generate_recipe_by_video_search(req: RecipeByVideoSearchRequest) -> RecipeResponse:
    """Generate recipe from a video search query"""
    cache_key = cache_manager.make_recipe_key("search", req.search_query, req.language)
    cached = cache_manager.get(cache_key)
    if cached:
        return RecipeResponse(**cached)

    prompt = recipe_by_video_search_prompt(
        search_query=req.search_query,
        servings=req.servings,
        language=req.language,
        dietary_filter=req.dietary_filter,
    )

    raw = await gemini_manager.generate_content(prompt)
    recipe = _parse_recipe_json(raw, RecipeInputType.VIDEO_SEARCH, req.language)

    cache_manager.set(cache_key, recipe.model_dump())
    return recipe


async def generate_recipe_by_image(
    image_data: bytes,
    servings: int,
    language: Language,
    dietary_filter: DietaryFilter,
) -> RecipeResponse:
    """Generate recipe from food image using Gemini multimodal"""
    # Don't cache image requests (each image is unique)
    prompt = recipe_from_image_prompt(
        servings=servings,
        language=language,
        dietary_filter=dietary_filter,
    )

    raw = await gemini_manager.generate_content(prompt, image_data=image_data)
    recipe = _parse_recipe_json(raw, RecipeInputType.IMAGE, language)
    recipe.servings = servings
    return recipe


async def get_ingredient_substitutions(
    ingredient: str,
    recipe_context: Optional[str],
    dietary_filter: DietaryFilter,
) -> dict:
    """Get substitution suggestions for an ingredient"""
    cache_key = cache_manager.make_recipe_key("substitution", ingredient, str(dietary_filter))
    cached = cache_manager.get(cache_key)
    if cached:
        return cached

    prompt = substitution_prompt(ingredient, recipe_context or "", dietary_filter)
    raw = await gemini_manager.generate_content(prompt)

    # Parse JSON
    cleaned = raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
    try:
        result = json.loads(cleaned)
    except json.JSONDecodeError:
        import re
        cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
        result = json.loads(cleaned)

    cache_manager.set(cache_key, result)
    return result


async def get_smart_fridge_suggestions(ingredients: list, language: Language) -> dict:
    """Suggest dishes based on fridge contents"""
    cache_key = cache_manager.make_recipe_key("fridge", ",".join(sorted(ingredients)), language)
    cached = cache_manager.get(cache_key)
    if cached:
        return cached

    prompt = smart_fridge_prompt(ingredients, language)
    raw = await gemini_manager.generate_content(prompt)

    cleaned = raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
    try:
        result = json.loads(cleaned)
    except json.JSONDecodeError:
        import re
        cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
        result = json.loads(cleaned)

    cache_manager.set(cache_key, result)
    return result
