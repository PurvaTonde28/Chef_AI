"""
Voice API Router
- POST /api/voice/translate   - translate text
- POST /api/voice/simplify    - simplify a step  
- POST /api/voice/ask         - FREE-FORM cooking question answered by Gemini (spoken response)
"""

import logging
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.gemini_manager import gemini_manager
from app.models.recipe import Language

logger = logging.getLogger(__name__)
router = APIRouter()
limiter = Limiter(key_func=get_remote_address)

LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi",
    "mr": "Marathi",
}


class TranslateRequest(BaseModel):
    text: str
    target_language: Language


class SimplifyRequest(BaseModel):
    step_text: str
    language: Language = Language.ENGLISH


class AskRequest(BaseModel):
    question: str
    recipe_title: str
    current_step: str
    all_ingredients: str
    language: Language = Language.ENGLISH


@router.post("/ask")
@limiter.limit("30/minute")
async def ask_cooking_question(request: Request, req: AskRequest):
    """
    Answer any free-form mid-cook question using Gemini.
    Response is short, spoken-friendly (no markdown, no bullets).
    """
    lang_name = LANGUAGE_NAMES.get(req.language, "English")

    prompt = f"""You are a helpful voice cooking assistant. The user is cooking "{req.recipe_title}".

Current step: "{req.current_step}"
Ingredients: {req.all_ingredients}

The user asks: "{req.question}"

Rules:
- Answer in {lang_name}
- Keep it SHORT: 2-3 sentences maximum
- No bullet points, no markdown, no lists
- Speak naturally as if talking to someone in a kitchen
- If asking about substitution, give 1-2 practical alternatives
- If asking about technique, explain simply
- Be warm and helpful

Answer:"""

    try:
        answer = await gemini_manager.generate_content(prompt)
        # Clean up any accidental markdown
        answer = answer.strip()
        answer = answer.replace('**', '').replace('*', '').replace('#', '').replace('`', '')
        return {"answer": answer, "language": req.language}
    except Exception as e:
        logger.error(f"Ask endpoint error: {e}")
        raise HTTPException(status_code=503, detail="Could not get answer. Please try again.")


@router.post("/translate")
@limiter.limit("20/minute")
async def translate_text(request: Request, req: TranslateRequest):
    lang_name = LANGUAGE_NAMES.get(req.target_language, "English")
    prompt = f"""Translate the following to {lang_name}. Return ONLY the translated text, nothing else.

{req.text}"""
    try:
        translated = await gemini_manager.generate_content(prompt)
        return {"original": req.text, "translated": translated.strip(), "language": req.target_language}
    except Exception as e:
        raise HTTPException(status_code=503, detail="Translation unavailable")


@router.post("/simplify")
@limiter.limit("20/minute")
async def simplify_step(request: Request, req: SimplifyRequest):
    lang_name = LANGUAGE_NAMES.get(req.language, "English")
    prompt = f"""You are a cooking assistant. Answer or simplify the following in {lang_name}.
Be SHORT (2-3 sentences), natural, no markdown, no bullets.

{req.step_text}

Answer:"""
    try:
        result = await gemini_manager.generate_content(prompt)
        result = result.strip().replace('**', '').replace('*', '').replace('#', '')
        return {"original": req.step_text, "simplified": result}
    except Exception as e:
        raise HTTPException(status_code=503, detail="Service unavailable")
