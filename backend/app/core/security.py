"""
Qest Awfar Security & Authentication Module

Provides authentication and authorization dependencies for FastAPI endpoints:
- Verifies Supabase Auth access tokens.
- Retrieves authoritative user roles from the public.users database table.
- Enforces role-based access control (e.g. require_admin).
- Never trusts client-supplied roles or identities.
"""

import base64
import hashlib
import hmac
import logging
import time
from typing import Any, Optional
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.db.supabase import get_supabase_client

logger = logging.getLogger(__name__)

# Bearer token extractor (auto_error=False allows returning custom 401 messages)
security_bearer = HTTPBearer(auto_error=False)


class AuthenticatedUser(BaseModel):
    """Authenticated user context with verified identity and role."""
    id: str
    email: Optional[str] = None
    role: str = "guest"

    @property
    def is_admin(self) -> bool:
        return self.role.lower() == "admin"


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security_bearer),
    db: Client = Depends(get_supabase_client),
) -> AuthenticatedUser:
    """
    Authenticate request via Supabase Auth access token.
    1. Extracts Bearer token from Authorization header.
    2. Validates token with Supabase Auth (cryptographic validation).
    3. Fetches the authoritative role from the public.users table.
    4. Rejects invalid, missing, or expired tokens with HTTP 401.
    """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials.strip()

    # Step 1: Validate token using Supabase Auth
    user_id: Optional[str] = None
    user_email: Optional[str] = None

    try:
        # If client has auth.get_user method (supabase-py)
        if hasattr(db, "auth") and callable(getattr(db.auth, "get_user", None)):
            auth_response = db.auth.get_user(token)
            user_obj = getattr(auth_response, "user", None) or auth_response
            if isinstance(user_obj, dict):
                user_id = user_obj.get("id")
                user_email = user_obj.get("email")
            elif user_obj is not None:
                user_id = getattr(user_obj, "id", None)
                user_email = getattr(user_obj, "email", None)
        else:
            raise ValueError("Supabase auth client not initialized")
    except Exception as auth_err:
        logger.warning("Token validation failed: %s", auth_err)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token did not contain a valid user identity.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Step 2: Query public.users for the authoritative role (auto-provision 'seller' if missing)
    try:
        user_res = db.table("users").select("id, role").eq("id", str(user_id)).execute()
        rows = user_res.data or []
        if not rows:
            logger.info("Auto-provisioning public.users seller profile for authenticated user %s", user_id)
            try:
                insert_res = db.table("users").insert({"id": str(user_id), "role": "seller"}).execute()
                rows = insert_res.data or []
            except Exception as prov_err:
                logger.warning("Profile auto-provision insert note for %s: %s", user_id, prov_err)
                retry_res = db.table("users").select("id, role").eq("id", str(user_id)).execute()
                rows = retry_res.data or []

        if not rows:
            logger.warning("User %s authenticated via Auth but missing in public.users table", user_id)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User profile not found.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        role = str(rows[0].get("role", "seller")).strip().lower()
    except HTTPException:
        raise
    except Exception as db_err:
        logger.error("Failed to fetch user role from database: %s", db_err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve user authorization profile.",
        )

    return AuthenticatedUser(
        id=str(user_id),
        email=user_email,
        role=role,
    )


def require_admin(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """
    Authorization dependency that restricts endpoint access strictly to admin users.
    Rejects non-admin users (e.g. sellers, guests) with HTTP 403 Forbidden.
    """
    if not current_user.is_admin:
        logger.warning("Access denied: User %s with role '%s' attempted admin access", current_user.id, current_user.role)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Admin access required.",
        )
    return current_user


# ==========================================
# Guest Upload Authorization (Phase 5)
# ==========================================

UPLOAD_TOKEN_EXPIRY_SECONDS = 48 * 3600  # 48 hours validity for guest upload session


def generate_upload_token(listing_id: str, expires_in: int = UPLOAD_TOKEN_EXPIRY_SECONDS) -> str:
    """
    Generate a stateless HMAC-signed upload authorization token for a listing.
    Enables guest sellers to upload images without an account while preventing
    unauthorized users who merely know a listing UUID from uploading images to it.
    """
    from app.core.config import settings

    secret = (settings.supabase_secret_key or "qest-awfar-default-upload-secret").encode("utf-8")
    expires_at = int(time.time()) + expires_in
    message = f"{listing_id}:{expires_at}".encode("utf-8")
    signature = hmac.new(secret, message, hashlib.sha256).hexdigest()
    raw_token = f"{listing_id}:{expires_at}:{signature}"
    return base64.urlsafe_b64encode(raw_token.encode("utf-8")).decode("utf-8")


def verify_upload_token(listing_id: str, token: Optional[str]) -> bool:
    """
    Verify that an HMAC upload token is authentic, unexpired, and matches the target listing.
    """
    if not token or not isinstance(token, str):
        return False
    token = token.strip()
    if not token:
        return False
    try:
        raw_token = base64.urlsafe_b64decode(token.encode("utf-8")).decode("utf-8")
        parts = raw_token.split(":")
        if len(parts) != 3:
            return False
        token_listing_id, expires_at_str, signature = parts
        if token_listing_id != listing_id:
            return False
        expires_at = int(expires_at_str)
        if time.time() > expires_at:
            return False
        from app.core.config import settings

        secret = (settings.supabase_secret_key or "qest-awfar-default-upload-secret").encode("utf-8")
        message = f"{listing_id}:{expires_at}".encode("utf-8")
        expected_sig = hmac.new(secret, message, hashlib.sha256).hexdigest()
        return hmac.compare_digest(signature, expected_sig)
    except Exception as err:
        logger.warning("Upload token verification error: %s", err)
        return False

