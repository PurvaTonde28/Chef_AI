"""
Prompt templates for all Gemini API calls.
Centralizing prompts makes them easy to tune and maintain.
"""

from app.models.recipe import Language, DietaryFilter


LANGUAGE_NAMES = {
    Language.ENGLISH: "English",
    Language.HINDI: "Hindi",
    Language.MARATHI: "Marathi",
}

DIETARY_INSTRUCTIONS = {
    DietaryFilter.VEGETARIAN: "The recipe MUST be vegetarian (no meat, poultry, or seafood).",
    DietaryFilter.VEGAN: "The recipe MUST be vegan (no animal products whatsoever).",
    DietaryFilter.GLUTEN_FREE: "The recipe MUST be gluten-free (no wheat, barley, rye).",
    DietaryFilter.DAIRY_FREE: "The recipe MUST be dairy-free (no milk, cheese, butter, cream).",
    DietaryFilter.LOW_CALORIE: "Keep the recipe low-calorie (under 400 calories per serving).",
    DietaryFilter.KETO: "The recipe MUST be keto-friendly (low-carb, high-fat).",
    DietaryFilter.NONE: "",
}


def _base_recipe_json_schema() -> str:
    """JSON schema that all recipe prompts must follow"""
    return """
Respond ONLY with a valid JSON object. No markdown, no code fences, no explanation.
Use this exact schema:
{
  "title": "Recipe Title",
  "description": "Brief 1-2 sentence description",
  "cuisine_type": "e.g. Indian, Italian, Chinese",
  "difficulty": "Easy|Medium|Hard",
  "prep_time_minutes": 15,
  "cook_time_minutes": 30,
  "total_time_minutes": 45,
  "servings": 4,
  "ingredients": [
    {"name": "ingredient name", "amount": "2", "unit": "cups", "notes": "optional note"}
  ],
  "steps": [
    {"step_number": 1, "instruction": "Full detailed instruction.", "duration_minutes": 5, "tips": "optional tip"}
  ],
  "nutrition": {
    "calories": 350,
    "protein_g": 20.5,
    "carbs_g": 45.0,
    "fat_g": 12.0,
    "fiber_g": 5.0,
    "per_serving": true
  },
  "substitutions": [
    {"ingredient": "butter", "substitutes": ["ghee", "coconut oil"], "notes": "Use same quantity"}
  ],
  "tips": ["Tip 1", "Tip 2"],
  "tags": ["quick", "healthy", "vegetarian"]
}
"""


def recipe_by_name_prompt(
    recipe_name: str,
    servings: int,
    language: Language,
    dietary_filter: DietaryFilter,
    simplify: bool,
) -> str:
    lang = LANGUAGE_NAMES[language]
    dietary = DIETARY_INSTRUCTIONS.get(dietary_filter, "")
    beginner = "Write steps in very simple language for complete beginners. Break every step into tiny sub-actions." if simplify else ""

    return f"""You are an expert chef and cooking instructor. Generate a complete, detailed recipe for "{recipe_name}".

Requirements:
- Servings: {servings}
- Language: Respond entirely in {lang}
- {dietary}
- {beginner}
- Include realistic nutrition estimates per serving
- Include at least 2 ingredient substitution suggestions
- Include practical cooking tips
- Steps must be clear, numbered, and actionable

{_base_recipe_json_schema()}"""


def recipe_by_ingredients_prompt(
    ingredients: list,
    servings: int,
    language: Language,
    dietary_filter: DietaryFilter,
    simplify: bool,
) -> str:
    lang = LANGUAGE_NAMES[language]
    dietary = DIETARY_INSTRUCTIONS.get(dietary_filter, "")
    beginner = "Write steps in very simple language for complete beginners." if simplify else ""
    ingredient_list = ", ".join(ingredients)

    return f"""You are an expert chef. Create the BEST possible recipe using these available ingredients: {ingredient_list}

Requirements:
- Use as many of the listed ingredients as possible
- Servings: {servings}
- Language: Respond entirely in {lang}
- {dietary}
- {beginner}
- You may suggest 2-3 additional basic pantry staples if needed
- Include realistic nutrition estimates
- Include substitution suggestions

{_base_recipe_json_schema()}"""


def recipe_by_transcript_prompt(
    transcript: str,
    servings: int,
    language: Language,
    dietary_filter: DietaryFilter,
) -> str:
    lang = LANGUAGE_NAMES[language]
    dietary = DIETARY_INSTRUCTIONS.get(dietary_filter, "")

    return f"""You are an expert chef and food content analyst. 
Analyze this YouTube cooking video transcript and extract a complete, structured recipe from it.

TRANSCRIPT:
{transcript}

Requirements:
- Extract ALL ingredients mentioned with amounts
- Extract ALL cooking steps in order
- Servings: {servings}
- Language: Respond entirely in {lang}
- {dietary}
- If amounts are not mentioned, estimate reasonable quantities
- Include nutrition estimates
- Include any tips or substitutions mentioned

{_base_recipe_json_schema()}"""


def recipe_by_video_search_prompt(
    search_query: str,
    servings: int,
    language: Language,
    dietary_filter: DietaryFilter,
) -> str:
    lang = LANGUAGE_NAMES[language]
    dietary = DIETARY_INSTRUCTIONS.get(dietary_filter, "")

    return f"""You are an expert chef. Generate the best recipe matching this cooking search: "{search_query}"

Requirements:
- Servings: {servings}
- Language: Respond entirely in {lang}
- {dietary}
- Make it authentic and detailed as if from a professional chef
- Include nutrition estimates
- Include substitutions

{_base_recipe_json_schema()}"""


def recipe_from_image_prompt(
    servings: int,
    language: Language,
    dietary_filter: DietaryFilter,
) -> str:
    lang = LANGUAGE_NAMES[language]
    dietary = DIETARY_INSTRUCTIONS.get(dietary_filter, "")

    return f"""You are an expert chef and food identification AI. 
Look at this food image and:
1. Identify the dish
2. Generate a complete recipe to recreate it

Requirements:
- Servings: {servings}
- Language: Respond entirely in {lang}
- {dietary}
- Be specific about ingredients and techniques visible in the image
- Include nutrition estimates
- Include substitutions

{_base_recipe_json_schema()}"""


def substitution_prompt(ingredient: str, recipe_context: str, dietary_filter: DietaryFilter) -> str:
    dietary = DIETARY_INSTRUCTIONS.get(dietary_filter, "")
    context = f"in a recipe for {recipe_context}" if recipe_context else ""

    return f"""You are a culinary expert. Suggest ingredient substitutions for "{ingredient}" {context}.

{dietary}

Respond ONLY with valid JSON (no markdown, no code fences):
{{
  "ingredient": "{ingredient}",
  "substitutes": [
    {{
      "substitute": "substitute name",
      "ratio": "1:1 or e.g. use 3/4 amount",
      "flavor_impact": "minimal|slight|moderate|significant",
      "notes": "Brief note about the substitution",
      "best_for": "baking|cooking|both"
    }}
  ]
}}

Provide 3-5 substitution options. Be practical and specific."""


def nutrition_prompt(recipe_title: str, ingredients: list) -> str:
    ingredient_list = "\n".join(f"- {i}" for i in ingredients)
    return f"""Calculate nutrition facts for this recipe: {recipe_title}

Ingredients:
{ingredient_list}

Respond ONLY with valid JSON:
{{
  "calories": 350,
  "protein_g": 20.5,
  "carbs_g": 45.0,
  "fat_g": 12.0,
  "fiber_g": 5.0,
  "sodium_mg": 450,
  "sugar_g": 8.0,
  "per_serving": true
}}"""


def smart_fridge_prompt(ingredients: list, language: Language) -> str:
    lang = LANGUAGE_NAMES[language]
    ingredient_list = ", ".join(ingredients)

    return f"""You are a creative chef. I have these ingredients in my fridge/pantry: {ingredient_list}

Suggest 5 different dishes I can make with various combinations of these ingredients.
Language: {lang}

Respond ONLY with valid JSON (no markdown):
{{
  "suggestions": [
    {{
      "dish_name": "Name",
      "uses_ingredients": ["ingredient1", "ingredient2"],
      "missing_ingredients": ["any needed ingredients not in list"],
      "difficulty": "Easy|Medium|Hard",
      "time_minutes": 30,
      "description": "Brief description"
    }}
  ]
}}"""
