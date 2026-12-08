"""
Qest Awfar Admin Schemas

Pydantic models for admin listing review, approval, and rejection workflows.
Unlike public schemas, admin schemas legitimately include seller contact info
and full financing verification metadata necessary for administrative reviews.
"""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class AdminSellerInfo(BaseModel):
    """Seller contact details accessible strictly to authorized administrators."""
    user_id: Optional[str] = None
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None


class AdminFinancingInfo(BaseModel):
    """Full financing details including administrative verification fields."""
    id: Optional[str] = None
    financing_company: str
    seller_compensation: float
    monthly_installment: float
    remaining_installments: int
    total_remaining_amount: float
    is_verified: bool = False
    verification_note: Optional[str] = None
    verified_by: Optional[str] = None
    verified_at: Optional[datetime] = None


class AdminListingDetail(BaseModel):
    """Comprehensive listing detail for administrative review."""
    id: str
    brand: str
    model: str
    year: int
    mileage_km: int
    city: str
    transmission: str
    fuel_type: str
    color: str
    title_ar: Optional[str] = None
    title_en: Optional[str] = None
    status: str
    payment_status: str = "unpaid"
    created_at: datetime
    updated_at: Optional[datetime] = None
    status_updated_at: Optional[datetime] = None
    seller: AdminSellerInfo
    financing: Optional[AdminFinancingInfo] = None
    images: List[str] = Field(default_factory=list)


class AdminListingListResponse(BaseModel):
    """Paginated list of listings for admin dashboard."""
    items: List[AdminListingDetail]
    total: int
    page: int
    per_page: int
    total_pages: int


class AdminApproveRequest(BaseModel):
    """Optional payload for listing approval."""
    verification_note: Optional[str] = Field(
        None,
        max_length=500,
        description="Optional internal administrative verification notes."
    )


class AdminRejectRequest(BaseModel):
    """Required payload for listing rejection."""
    rejection_reason: str = Field(
        ...,
        min_length=1,
        max_length=500,
        description="Non-empty explanation for why the listing was rejected."
    )


class AdminRemoveRequest(BaseModel):
    """Required payload for removing an already-approved listing from the marketplace."""
    reason: str = Field(
        ...,
        min_length=1,
        max_length=500,
        description="Non-empty moderation reason for removing the approved listing."
    )


class AdminStatsResponse(BaseModel):
    """Aggregated admin dashboard statistics across all database statuses."""
    total: int = 0
    pending_payment: int = 0
    pending_review: int = 0
    approved: int = 0
    rejected: int = 0
    sold: int = 0
    total_equity_volume: float = 0.0


class AdminActionResponse(BaseModel):
    """Response returned upon approving or rejecting a listing."""
    listing_id: str
    status: str
    message: str
    updated_at: datetime
    verification_note: Optional[str] = None
