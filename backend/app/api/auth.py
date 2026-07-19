"""
NexClip auth API endpoints.

AUTH MODE: ENFORCED
All protected endpoints require a valid JWT Bearer token.
Users are authenticated against the database.
Admin privileges are granted via backend/app/admin/admins.json.
"""

import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    oauth2_scheme,
    verify_password,
)
from app.db.database import get_db
from app.db.models import User
from app.schemas import TokenResponse, UserLogin, UserRegister, UserResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
settings = get_settings()

# ── Admin list path ─────────────────────────────────────────────
# auth.py lives at:  backend/app/api/auth.py
# admins.json lives: backend/app/admin/admins.json
_ADMINS_FILE = Path(__file__).resolve().parent.parent / "admin" / "admins.json"


def _load_admin_list() -> list[dict]:
    """Read admins.json. Returns [] on any error — fail open never happens."""
    try:
        with open(_ADMINS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data.get("admins", [])
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def is_admin_user(user: User) -> bool:
    """Return True if this user's email OR username appears in admins.json."""
    admins = _load_admin_list()
    email_lower = (user.email or "").lower().strip()
    username_lower = (user.username or "").lower().strip()
    for entry in admins:
        if (
            entry.get("email", "").lower().strip() == email_lower
            or entry.get("username", "").lower().strip() == username_lower
        ):
            return True
    return False


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    Validates the Bearer JWT and returns the authenticated User.
    Raises 401 if the token is missing, invalid, or the user no longer exists.
    """
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated — please log in",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(token)
    user_id: str | None = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(
        User.id == user_id,
        User.is_active == True,  # noqa: E712
    ).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or deactivated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


# ── Endpoints ─────────────────────────────────────────────────────

@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    """Register a new user account."""
    # Check duplicates first (fast, no hashing yet)
    if db.query(User).filter(User.email == payload.email.lower().strip()).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )
    if db.query(User).filter(User.username == payload.username.lower().strip()).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken. Please choose another.",
        )

    # Hash password (bcrypt — CPU intensive, but fast enough for sync endpoint)
    hashed = hash_password(payload.password)

    user = User(
        email=payload.email.lower().strip(),
        username=payload.username.lower().strip(),
        hashed_password=hashed,
        full_name=(payload.full_name or "").strip(),
        avatar_url="",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": user.id})
    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    """Authenticate a user and return a JWT token."""
    user = db.query(User).filter(
        User.email == payload.email.lower().strip()
    ).first()

    # Use constant-time comparison to avoid timing attacks
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated",
        )

    token = create_access_token({"sub": user.id})
    return TokenResponse(
        access_token=token,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.get("/admin-check")
def check_admin(current_user: User = Depends(get_current_user)):
    """Return whether the current user is an admin."""
    return {"is_admin": is_admin_user(current_user)}
