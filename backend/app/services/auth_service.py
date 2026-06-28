"""
Authentication service.
Handles user registration, login, and profile management via Supabase.
Passwords hashed with bcrypt; sessions via JWT.
"""

import logging
from typing import Optional
# from passlib.context import CryptContext
from fastapi import HTTPException, status

from app.core.security import create_access_token
from app.models.user import RegisterRequest, LoginRequest, UserResponse, AuthResponse
from app.utils.database import get_supabase

logger = logging.getLogger(__name__)

# Bcrypt password hashing context
# pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# def hash_password(password: str) -> str:
#     return pwd_context.hash(password)


# def verify_password(plain: str, hashed: str) -> bool:
#     return pwd_context.verify(plain, hashed)


import bcrypt as _bcrypt

def hash_password(password: str) -> str:
    # Truncate to 72 bytes — bcrypt hard limit
    password_bytes = password.encode("utf-8")[:72]
    return _bcrypt.hashpw(password_bytes, _bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    try:
        plain_bytes = plain.encode("utf-8")[:72]
        return _bcrypt.checkpw(plain_bytes, hashed.encode("utf-8"))
    except Exception:
        return False


async def register_user(req: RegisterRequest) -> AuthResponse:
    """Register a new user"""
    db = get_supabase()
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")

    # Check if user already exists
    existing = db.table("users").select("id").eq("email", req.email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="Email already registered")

    # Hash password and create user
    hashed = hash_password(req.password)
    result = db.table("users").insert({
        "email": req.email,
        "password_hash": hashed,
        "full_name": req.full_name,
        "preferred_language": "en",
        "dietary_preference": "none",
    }).execute()

    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create user")

    user_data = result.data[0]
    user = UserResponse(
        id=user_data["id"],
        email=user_data["email"],
        full_name=user_data["full_name"],
        preferred_language=user_data.get("preferred_language", "en"),
        dietary_preference=user_data.get("dietary_preference", "none"),
    )

    token = create_access_token({"sub": user.id, "email": user.email})
    return AuthResponse(access_token=token, user=user)


async def login_user(req: LoginRequest) -> AuthResponse:
    """Authenticate user and return JWT token"""
    db = get_supabase()
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")

    result = db.table("users").select("*").eq("email", req.email).execute()
    if not result.data:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user_data = result.data[0]
    if not verify_password(req.password, user_data["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user = UserResponse(
        id=user_data["id"],
        email=user_data["email"],
        full_name=user_data["full_name"],
        preferred_language=user_data.get("preferred_language", "en"),
        dietary_preference=user_data.get("dietary_preference", "none"),
    )

    token = create_access_token({"sub": user.id, "email": user.email})
    return AuthResponse(access_token=token, user=user)


async def get_user_profile(user_id: str) -> UserResponse:
    """Fetch user profile"""
    db = get_supabase()
    if not db:
        raise HTTPException(status_code=503, detail="Database not available")

    result = db.table("users").select("*").eq("id", user_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")

    u = result.data[0]
    return UserResponse(
        id=u["id"],
        email=u["email"],
        full_name=u["full_name"],
        preferred_language=u.get("preferred_language", "en"),
        dietary_preference=u.get("dietary_preference", "none"),
    )
