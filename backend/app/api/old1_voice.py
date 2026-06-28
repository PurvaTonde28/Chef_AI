"""
Voice API Router

Endpoints:
- POST /api/voice/translate  - translate recipe step to target language
- POST /api/voice/simplify   - simplify a cooking step for beginners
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


@router.post("/translate")
@limiter.limit("20/minute")
async def translate_text(request: Request, req: TranslateRequest):
    """Translate a cooking instruction to a target language"""
    lang_name = LANGUAGE_NAMES.get(req.target_language, "English")

    prompt = f"""Translate the following cooking instruction to {lang_name}.
Keep it natural, clear, and appropriate for a cooking context.
Return ONLY the translated text, nothing else.

Text to translate:
{req.text}"""

    try:
        translated = await gemini_manager.generate_content(prompt)
        return {"original": req.text, "translated": translated.strip(), "language": req.target_language}
    except Exception as e:
        logger.error(f"Translation error: {e}")
        raise HTTPException(status_code=503, detail="Translation service unavailable")


@router.post("/simplify")
@limiter.limit("20/minute")
async def simplify_step(request: Request, req: SimplifyRequest):
    """Rewrite a cooking step in simpler language for beginners"""
    lang_name = LANGUAGE_NAMES.get(req.language, "English")

    prompt = f"""Rewrite this cooking instruction for a complete beginner in {lang_name}.
Use very simple language. Break it into very small, clear actions.
Explain any cooking terms. Return ONLY the simplified instruction.

Original step:
{req.step_text}"""

    try:
        simplified = await gemini_manager.generate_content(prompt)
        return {"original": req.step_text, "simplified": simplified.strip()}
    except Exception as e:
        logger.error(f"Simplify error: {e}")
        raise HTTPException(status_code=503, detail="Simplify service unavailable")
