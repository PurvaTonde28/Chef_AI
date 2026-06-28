"""
Recipe Generation Service

All recipe generation flows go through here.
YouTube flow now:
1. Try transcript → full recipe from transcript
2. Transcript fails → get video title via oEmbed → recipe by title
3. Both fail → return clear error to user (no silent wrong recipe)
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
from app.utils.youtube import get_youtube_info

logger = logging.getLogger(__name__)


def _parse_recipe_json(raw: str, source_type: RecipeInputType, language: Language) -> RecipeResponse:
    """Parse Gemini JSON response into RecipeResponse. Handles markdown fences."""
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        lines = cleaned.split("\n")
        cleaned = "\n".join(lines[1:-1] if lines[-1].strip() == "```" else lines[1:])
    cleaned = cleaned.strip()

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        import re
        cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Gemini JSON: {e}\nRaw: {raw[:500]}")
            raise ValueError(f"Gemini returned invalid JSON: {e}")

    ingredients = []
    for ing in data.get("ingredients", []):
        if isinstance(ing, dict):
            ingredients.append(Ingredient(
                name=ing.get("name", "Unknown"),
                amount=str(ing.get("amount", "")),
                unit=ing.get("unit"),
                notes=ing.get("notes"),
            ))

    steps = []
    for i, step in enumerate(data.get("steps", []), 1):
        if isinstance(step, dict):
            steps.append(CookingStep(
                step_number=step.get("step_number", i),
                instruction=step.get("instruction", ""),
                duration_minutes=step.get("duration_minutes"),
                tips=step.get("tips"),
            ))

    nutrition = None
    if data.get("nutrition"):
        n = data["nutrition"]
        nutrition = NutritionInfo(
            calories=n.get("calories"),
            protein_g=n.get("protein_g"),
            carbs_g=n.get("carbs_g"),
            fat_g=n.get("fat_g"),
            fiber_g=n.get("fiber_g"),
            per_serving=n.get("per_serving", True),
        )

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
    cache_key = cache_manager.make_recipe_key("name", req.recipe_name, req.language)
    cached = cache_manager.get(cache_key)
    if cached:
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
    """
    YouTube recipe generation.

    Priority:
    1. Transcript available → generate from transcript (most accurate)
    2. Transcript unavailable → fetch video title → generate from title
    3. Both fail → raise clear error (don't silently generate wrong recipe)

    Cache key uses the full URL so different videos never collide.
    """
    # Use URL as cache key (unique per video)
    cache_key = cache_manager.make_transcript_key(req.youtube_url)
    cached = cache_manager.get(cache_key)
    if cached:
        logger.info(f"Cache hit for YouTube URL: {req.youtube_url[:50]}")
        return RecipeResponse(**cached)

    # Fetch transcript AND title in parallel (title via oEmbed, fast)
    logger.info(f"Fetching YouTube info for: {req.youtube_url[:60]}")
    transcript, video_title = get_youtube_info(req.youtube_url)

    logger.info(f"YouTube fetch result — transcript: {'YES' if transcript else 'NO'}, title: '{video_title}'")

    if transcript:
        # Best case: use full transcript
        logger.info("Generating recipe from transcript")
        prompt = recipe_by_transcript_prompt(
            transcript=transcript,
            servings=req.servings,
            language=req.language,
            dietary_filter=req.dietary_filter,
        )
    elif video_title:
        # Good fallback: use video title as recipe name
        logger.info(f"Transcript unavailable. Using video title: '{video_title}'")
        prompt = recipe_by_name_prompt(
            recipe_name=video_title,
            servings=req.servings,
            language=req.language,
            dietary_filter=req.dietary_filter,
            simplify=False,
        )
    else:
        # Both failed - don't guess, tell the user
        raise ValueError(
            "Could not extract recipe from this YouTube video. "
            "The video may have transcripts disabled or be private. "
            "Try pasting the recipe name directly instead."
        )

    raw = await gemini_manager.generate_content(prompt)
    recipe = _parse_recipe_json(raw, RecipeInputType.YOUTUBE_URL, req.language)

    # Tag where the recipe came from
    if transcript:
        recipe.tags = list(set(recipe.tags + ["from-transcript", "youtube"]))
    elif video_title:
        recipe.tags = list(set(recipe.tags + ["from-title", "youtube"]))
        recipe.description = f"Based on: \"{video_title}\". " + recipe.description

    cache_manager.set(cache_key, recipe.model_dump())
    return recipe


async def generate_recipe_by_video_search(req: RecipeByVideoSearchRequest) -> RecipeResponse:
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
    cache_key = cache_manager.make_recipe_key("substitution", ingredient, str(dietary_filter))
    cached = cache_manager.get(cache_key)
    if cached:
        return cached

    prompt = substitution_prompt(ingredient, recipe_context or "", dietary_filter)
    raw = await gemini_manager.generate_content(prompt)

    cleaned = raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
    import re
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
    result = json.loads(cleaned)
    cache_manager.set(cache_key, result)
    return result


async def get_smart_fridge_suggestions(ingredients: list, language: Language) -> dict:
    cache_key = cache_manager.make_recipe_key("fridge", ",".join(sorted(ingredients)), language)
    cached = cache_manager.get(cache_key)
    if cached:
        return cached

    prompt = smart_fridge_prompt(ingredients, language)
    raw = await gemini_manager.generate_content(prompt)

    cleaned = raw.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
    import re
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
    result = json.loads(cleaned)
    cache_manager.set(cache_key, result)
    return result
