"""
Qest Awfar Backend Configuration Module

Handles environment variable loading and Supabase client initialization.
All secrets are loaded from .env file and should NEVER be hardcoded.
"""

import os
from typing import Any, Optional
from pathlib import Path
from dotenv import load_dotenv

try:
    from supabase import create_client, Client
except ImportError:
    create_client = None
    Client = Any

# Load environment variables from backend/.env or cwd .env
_backend_env = Path(__file__).resolve().parent.parent.parent / ".env"
if _backend_env.exists():
    load_dotenv(dotenv_path=_backend_env)
else:
    load_dotenv()


class Settings:
    """Configuration settings loaded from environment variables."""

    @property
    def supabase_url(self) -> str:
        return os.getenv("SUPABASE_URL", "")

    @property
    def supabase_secret_key(self) -> str:
        return os.getenv("SUPABASE_SECRET_KEY", "")

    @property
    def cors_origins(self) -> list:
        import json

        default_origins = [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://qist-over.vercel.app",
        ]
        raw = os.getenv("CORS_ORIGINS", ",".join(default_origins)).strip()

        parsed_items: list[str] = []
        if raw.startswith("[") and raw.endswith("]"):
            try:
                loaded = json.loads(raw)
                if isinstance(loaded, list):
                    parsed_items = [str(item) for item in loaded]
            except (ValueError, TypeError):
                parsed_items = [raw]
        else:
            parsed_items = raw.replace(";", ",").split(",")

        origins: list[str] = []
        for item in parsed_items:
            cleaned = item.strip().strip('"').strip("'").rstrip("/")
            if cleaned and cleaned != "*" and cleaned not in origins:
                origins.append(cleaned)

        for default_origin in default_origins:
            if default_origin not in origins:
                origins.append(default_origin)
        return origins

    @property
    def storage_bucket(self) -> str:
        return os.getenv("STORAGE_BUCKET", "car-listings-private")

    @property
    def signed_url_expiry_seconds(self) -> int:
        return int(os.getenv("SIGNED_URL_EXPIRY_SECONDS", "3600"))

    @property
    def listing_fee_egp(self) -> float:
        return float(os.getenv("LISTING_FEE_EGP", "200"))

    @property
    def instapay_recipient_name(self) -> str:
        return os.getenv("INSTAPAY_RECIPIENT_NAME", "").strip()

    @property
    def instapay_recipient_handle(self) -> str:
        return os.getenv("INSTAPAY_RECIPIENT_HANDLE", "").strip()

    @property
    def instapay_recipient_phone(self) -> str:
        return os.getenv("INSTAPAY_RECIPIENT_PHONE", "").strip()

    @property
    def instapay_instructions_ar(self) -> str:
        return os.getenv("INSTAPAY_INSTRUCTIONS_AR", "").strip()

    @property
    def instapay_instructions_en(self) -> str:
        return os.getenv("INSTAPAY_INSTRUCTIONS_EN", "").strip()

    # Supabase client (initialized lazily)
    _supabase_client: Optional[Client] = None

    @property
    def supabase(self) -> Client:
        """Get Supabase client, initializing if needed."""
        if self._supabase_client is None:
            if not self.supabase_url or not self.supabase_secret_key:
                raise ValueError("Supabase URL and Secret Key must be configured")
            if create_client is None:
                raise ImportError("The 'supabase' library is required to connect to Supabase.")
            self._supabase_client = create_client(
                self.supabase_url,
                self.supabase_secret_key
            )
        return self._supabase_client

    def is_configured(self) -> bool:
        """Check if required Supabase credentials are set."""
        return bool(self.supabase_url and self.supabase_secret_key)


# Create global settings instance
settings = Settings()


def check_configuration() -> dict:
    """Safe configuration status reporting without exposing secret values."""
    key = settings.supabase_secret_key
    is_jwt = bool(key and key.startswith("ey") and len(key.split(".")) == 3)
    return {
        "supabase_url_configured": bool(settings.supabase_url),
        "supabase_secret_key_configured": bool(key),
        "supabase_secret_key_valid_jwt": is_jwt,
        "supabase_configured": settings.is_configured(),
        "storage_bucket": settings.storage_bucket,
        "cors_origins": settings.cors_origins,
    }
