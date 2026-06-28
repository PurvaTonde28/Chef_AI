"""
Pydantic models for user authentication and profiles.
"""

from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator
from datetime import datetime


# ---- Request Models ----

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, v):
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = None
    preferred_language: Optional[str] = "en"
    dietary_preference: Optional[str] = "none"


# ---- Response Models ----

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    preferred_language: str = "en"
    dietary_preference: str = "none"
    created_at: Optional[datetime] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
