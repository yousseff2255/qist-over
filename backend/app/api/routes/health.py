"""
Qest Awfar API Health Routes

Health check endpoint for backend verification.
"""

from fastapi import APIRouter
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Health Check")
def health_check():
    """
    Health check endpoint to confirm the backend is running.
    
    Returns simple status indicating the application is running.
    Does NOT include Supabase connectivity check - that would mix
    infrastructure health with application health.
    """
    return {"status": "ok", "message": "Qest Awfar backend is running"}
