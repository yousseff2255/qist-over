"""
Qest Awfar Auth API Routes

Provides registration (without email verification) and authenticated session inspection endpoints.
Relies on Supabase Auth Admin API for instant account creation without triggering SMTP email rate limits,
paired with per-IP rate limiting and authoritative role lookup in public.users.
"""

import logging
import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_client

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

# Per-IP sliding-window rate limiter for registration (protects against abuse
# without hitting Supabase's built-in 2-emails/hour SMTP limit)
REGISTER_RATE_LIMIT_MAX = 8
REGISTER_RATE_LIMIT_WINDOW_SECONDS = 900  # 15 minutes
_register_attempts: Dict[str, Deque[float]] = defaultdict(deque)
_rate_lock = Lock()


def _check_register_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    cutoff = now - REGISTER_RATE_LIMIT_WINDOW_SECONDS
    with _rate_lock:
        dq = _register_attempts[client_ip]
        while dq and dq[0] < cutoff:
            dq.popleft()
        if len(dq) >= REGISTER_RATE_LIMIT_MAX:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="تم إجراء عدد كبير جداً من المحاولات. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.",
            )
        dq.append(now)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(
        ...,
        pattern=r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$",
    )
    password: str = Field(..., min_length=6, max_length=128)


class RegisterResponse(BaseModel):
    id: str
    email: str
    role: str = "seller"
    message: str


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register New User Account",
    description="Creates a confirmed Supabase Auth user without requiring email verification, and provisions a seller profile in public.users.",
)
def register_user(
    payload: RegisterRequest,
    request: Request,
    db=Depends(get_supabase_client),
):
    """
    Create a new user account directly via Supabase Auth Admin API with email_confirm=True.
    - Enforces per-IP rate limiting.
    - Does not send confirmation emails (avoids Supabase SMTP rate limits).
    - Assigns default 'seller' role in public.users without overwriting existing roles.
    """
    client_ip = request.client.host if request.client else "unknown"
    _check_register_rate_limit(client_ip)

    clean_email = payload.email.strip().lower()
    clean_name = payload.full_name.strip()

    try:
        created = db.auth.admin.create_user(
            {
                "email": clean_email,
                "password": payload.password,
                "email_confirm": True,
                "user_metadata": {"full_name": clean_name},
            }
        )
    except Exception as err:
        err_str = str(err).lower()
        if (
            "already" in err_str
            or "registered" in err_str
            or "exists" in err_str
            or "duplicate" in err_str
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.",
            )
        if "rate limit" in err_str or "too many" in err_str:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="تم إجراء عدد كبير جداً من المحاولات. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.",
            )
        logger.error("User registration failed for %s: %s", clean_email, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="تعذر إنشاء الحساب حالياً. يرجى المحاولة مرة أخرى.",
        )

    user_obj = getattr(created, "user", None) or created
    user_id: Optional[str] = (
        user_obj.get("id")
        if isinstance(user_obj, dict)
        else getattr(user_obj, "id", None)
    )
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="تعذر إتمام إنشاء الحساب.",
        )

    # Ensure public.users row exists with default 'seller' role without overwriting existing roles
    role = "seller"
    try:
        existing = db.table("users").select("id, role").eq("id", str(user_id)).execute()
        rows = existing.data or []
        if rows:
            role = str(rows[0].get("role", "seller")).strip().lower()
        else:
            db.table("users").insert({"id": str(user_id), "role": "seller"}).execute()
    except Exception as db_err:
        logger.warning("Failed to provision public.users during registration for %s: %s", user_id, db_err)

    return RegisterResponse(
        id=str(user_id),
        email=clean_email,
        role=role,
        message="Account created successfully.",
    )


@router.get(
    "/me",
    summary="Get Current Authenticated User",
    description="Returns the verified user ID, email, and authoritative application role from public.users.",
)
def get_me(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Return authenticated user profile and authoritative role."""
    return {
        "id": current_user.id,
        "email": current_user.email,
        "role": current_user.role,
        "is_admin": current_user.is_admin,
    }
