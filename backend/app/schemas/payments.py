"""
Qest Awfar Payment Schemas — Manual InstaPay Listing Payments
"""

from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class PaymentConfigResponse(BaseModel):
    """Publicly readable configuration for manual InstaPay listing payments."""
    listing_fee_egp: float
    currency: str = "EGP"
    payment_method: str = "instapay"
    recipient_name: str = ""
    recipient_handle: str = ""
    recipient_phone: str = ""
    instructions_ar: str = ""
    instructions_en: str = ""
    configured: bool = False


class PaymentSubmitResponse(BaseModel):
    """Response returned after seller submits InstaPay transfer details."""
    payment_id: str
    listing_id: str
    payment_status: str
    listing_status: str
    message: str
    created_at: datetime


class PaymentDetailResponse(BaseModel):
    """Payment record details for the listing owner or admin."""
    id: str
    listing_id: str
    user_id: str
    amount: float
    expected_fee: float
    currency: str = "EGP"
    payment_method: str = "instapay"
    sender_name: str
    sender_instapay_identifier: str
    transaction_reference: str
    transfer_date: date
    receipt_url: Optional[str] = None
    status: str
    rejection_reason: Optional[str] = None
    verified_by: Optional[str] = None
    verified_at: Optional[datetime] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class AdminPaymentQueueItem(BaseModel):
    """Combined payment + listing + seller details for admin payment verification."""
    payment: PaymentDetailResponse
    listing_title_ar: Optional[str] = None
    listing_title_en: Optional[str] = None
    brand: str
    model: str
    year: int
    listing_status: str
    seller_name: str
    seller_phone: Optional[str] = None
    seller_email: Optional[str] = None


class AdminPaymentListResponse(BaseModel):
    """Paginated list of payments for admin verification."""
    items: List[AdminPaymentQueueItem]
    total: int = Field(..., ge=0)
    page: int = Field(..., ge=1)
    per_page: int = Field(..., ge=1)
    total_pages: int = Field(..., ge=0)


class AdminPaymentRejectRequest(BaseModel):
    """Required reason when rejecting a submitted payment."""
    rejection_reason: str = Field(
        ...,
        min_length=1,
        max_length=500,
        description="Non-empty reason for rejecting the payment.",
    )


class AdminPaymentActionResponse(BaseModel):
    """Response returned upon confirming or rejecting a listing payment."""
    payment_id: str
    listing_id: str
    payment_status: str
    listing_status: str
    message: str
    verified_at: datetime
    rejection_reason: Optional[str] = None
