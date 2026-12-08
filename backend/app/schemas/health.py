"""
Qest Awfar API Health Check Schemas

Request/response schemas for the health check endpoint.
"""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response model for health check endpoint."""
    status: str
    message: str


class HealthCheck(BaseModel):
    """Request model for health check (none needed)."""