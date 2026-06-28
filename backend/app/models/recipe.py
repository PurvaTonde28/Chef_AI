"""
Pydantic data models for recipes.
Used for request validation and response serialization.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, field_validator
from enum import Enum


class Language(str, Enum):
    ENGLISH = "en"
    HINDI = "hi"
    MARATHI = "mr"


class DietaryFilter(str, Enum):
    VEGETARIAN = "vegetarian"
    VEGAN = "vegan"
    GLUTEN_FREE = "gluten_free"
    DAIRY_FREE = "dairy_free"
    LOW_CALORIE = "low_calorie"
    KETO = "keto"
    NONE = "none"


class RecipeInputType(str, Enum):
    RECIPE_NAME = "recipe_name"
    INGREDIENTS = "ingredients"
    YOUTUBE_URL = "youtube_url"
    IMAGE = "image"
    VIDEO_SEARCH = "video_search"


# ---- Request Models ----

class RecipeByNameRequest(BaseModel):
    recipe_name: str
    servings: int = 4
    language: Language = Language.ENGLISH
    dietary_filter: DietaryFilter = DietaryFilter.NONE
    simplify_for_beginner: bool = False

    @field_validator("recipe_name")
    @classmethod
    def validate_name(cls, v):
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Recipe name must be at least 2 characters")
        if len(v) > 200:
            raise ValueError("Recipe name too long")
        return v


class RecipeByIngredientsRequest(BaseModel):
    ingredients: List[str]
    servings: int = 4
    language: Language = Language.ENGLISH
    dietary_filter: DietaryFilter = DietaryFilter.NONE
    simplify_for_beginner: bool = False

    @field_validator("ingredients")
    @classmethod
    def validate_ingredients(cls, v):
        if not v:
            raise ValueError("At least one ingredient required")
        if len(v) > 30:
            raise ValueError("Maximum 30 ingredients allowed")
        return [i.strip() for i in v if i.strip()]


class RecipeByYouTubeRequest(BaseModel):
    youtube_url: str
    servings: int = 4
    language: Language = Language.ENGLISH
    dietary_filter: DietaryFilter = DietaryFilter.NONE

    @field_validator("youtube_url")
    @classmethod
    def validate_url(cls, v):
        v = v.strip()
        if "youtube.com" not in v and "youtu.be" not in v:
            raise ValueError("Must be a valid YouTube URL")
        return v


class RecipeByVideoSearchRequest(BaseModel):
    search_query: str
    servings: int = 4
    language: Language = Language.ENGLISH
    dietary_filter: DietaryFilter = DietaryFilter.NONE

    @field_validator("search_query")
    @classmethod
    def validate_query(cls, v):
        v = v.strip()
        if len(v) < 3:
            raise ValueError("Search query too short")
        return v


class ScaleServingsRequest(BaseModel):
    recipe_id: str
    new_servings: int

    @field_validator("new_servings")
    @classmethod
    def validate_servings(cls, v):
        if v < 1 or v > 100:
            raise ValueError("Servings must be between 1 and 100")
        return v


# ---- Response Models ----

class Ingredient(BaseModel):
    name: str
    amount: str
    unit: Optional[str] = None
    notes: Optional[str] = None


class CookingStep(BaseModel):
    step_number: int
    instruction: str
    duration_minutes: Optional[int] = None
    tips: Optional[str] = None


class NutritionInfo(BaseModel):
    calories: Optional[int] = None
    protein_g: Optional[float] = None
    carbs_g: Optional[float] = None
    fat_g: Optional[float] = None
    fiber_g: Optional[float] = None
    per_serving: bool = True


class SubstitutionInfo(BaseModel):
    ingredient: str
    substitutes: List[str]
    notes: str


class RecipeResponse(BaseModel):
    id: str
    title: str
    description: str
    cuisine_type: Optional[str] = None
    difficulty: str = "Medium"
    prep_time_minutes: int
    cook_time_minutes: int
    total_time_minutes: int
    servings: int
    ingredients: List[Ingredient]
    steps: List[CookingStep]
    nutrition: Optional[NutritionInfo] = None
    substitutions: Optional[List[SubstitutionInfo]] = None
    tips: Optional[List[str]] = None
    language: Language = Language.ENGLISH
    source_type: RecipeInputType
    tags: List[str] = []
    is_beginner_friendly: bool = False


class SubstitutionRequest(BaseModel):
    ingredient: str
    recipe_context: Optional[str] = None
    dietary_filter: DietaryFilter = DietaryFilter.NONE


class SubstitutionResponse(BaseModel):
    ingredient: str
    substitutes: List[SubstitutionInfo]
