"""
Authentication API Router

Endpoints:
- POST /api/auth/register
- POST /api/auth/login
- GET  /api/auth/me
- PUT  /api/auth/profile
"""

from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.models.user import RegisterRequest, LoginRequest, AuthResponse, UserResponse, UpdateProfileRequest
from app.services.auth_service import register_user, login_user, get_user_profile
from app.core.security import get_current_user
from app.utils.database import get_supabase

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


@router.post("/register", response_model=AuthResponse)
@limiter.limit("5/minute")
async def register(request: Request, req: RegisterRequest):
    """Register a new user account"""
    return await register_user(req)


@router.post("/login", response_model=AuthResponse)
@limiter.limit("10/minute")
async def login(request: Request, req: LoginRequest):
    """Login with email and password"""
    return await login_user(req)


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    """Get current authenticated user profile"""
    return await get_user_profile(current_user["user_id"])


@router.put("/profile", response_model=UserResponse)
async def update_profile(
    req: UpdateProfileRequest,
    current_user: dict = Depends(get_current_user),
):
    """Update user profile preferences"""
    db = get_supabase()
    if not db:
        from fastapi import HTTPException
        raise HTTPException(status_code=503, detail="Database not available")

    update_data = {}
    if req.full_name:
        update_data["full_name"] = req.full_name
    if req.preferred_language:
        update_data["preferred_language"] = req.preferred_language
    if req.dietary_preference:
        update_data["dietary_preference"] = req.dietary_preference

    if update_data:
        db.table("users").update(update_data).eq("id", current_user["user_id"]).execute()

    return await get_user_profile(current_user["user_id"])
