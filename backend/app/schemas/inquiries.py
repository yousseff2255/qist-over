"""
Qest Awfar Inquiries Schemas

Pydantic models for buyer inquiry submissions and responses.
SECURITY:
- Never accept internal metadata, status, source, or user_id from client.
- Never expose buyer phone or email in submission responses.
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, UUID4


class InquiryCreate(BaseModel):
    """
    Public guest inquiry submission payload.
    Validates buyer information and referenced listing UUID.
    """
    listing_id: UUID4 = Field(..., description="Target listing UUID")
    buyer_name: str = Field(..., min_length=1, max_length=100, description="Buyer name")
    buyer_phone: str = Field(..., min_length=7, max_length=25, description="Buyer phone number")
    buyer_email: Optional[str] = Field(
        None,
        pattern=r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$",
        description="Optional buyer email address"
    )
    message: str = Field(..., min_length=1, max_length=2000, description="Inquiry message text")


class InquiryCreateResponse(BaseModel):
    """Response returned upon successful inquiry submission."""
    id: str = Field(..., description="Unique inquiry ID")
    listing_id: str = Field(..., description="Associated listing ID")
    status: str = Field(default="new", description="Inquiry status")
    message: str = Field(default="Inquiry submitted successfully.", description="Status message")
    created_at: datetime = Field(..., description="Creation timestamp")
