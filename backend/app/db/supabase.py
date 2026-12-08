"""
Qest Awfar Supabase Client Module

Provides a centralized Supabase client instance for the backend.
All database operations should go through this module.

Security note: The Supabase service role key should only be used 
inside the backend, never exposed to the frontend.
The service_role_key bypasses RLS, so the backend must explicitly
enforce authorization and data-access rules.
"""

from typing import Any, Optional
try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.config import settings

_client_instance: Optional[Client] = None


def get_supabase_client() -> Client:
    """
    Get the Supabase client instance.
    Initializes lazily via settings to avoid import-time crashes when credentials
    are not yet loaded or during unit tests.
    """
    global _client_instance
    if _client_instance is None:
        _client_instance = settings.supabase
    return _client_instance


def get_client() -> Client:
    """Get the Supabase client instance (alias for get_supabase_client)."""
    return get_supabase_client()
