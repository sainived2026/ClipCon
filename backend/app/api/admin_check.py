"""
NexClip — Admin Check Endpoint
===================================
Returns whether the authenticated user is an admin.
Admin status is determined by backend/admins.json.
Does NOT throw 403 — simply returns {is_admin: true/false}.
Used by the frontend sidebar to conditionally render admin pages.
"""

from fastapi import APIRouter, Depends
from app.api.auth import get_current_user, is_admin_user
from app.db.models import User

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/admin-check")
def admin_check(current_user: User = Depends(get_current_user)):
    """Check if the current authenticated user has admin privileges."""
    admin = is_admin_user(current_user)
    return {
        "is_admin": admin,
        "email": current_user.email,
        "username": current_user.username,
    }
