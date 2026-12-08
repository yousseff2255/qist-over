"""
Qest Awfar Listings Schemas - Core Models

Pydantic models for listings, financing, images, and inquiries.
Designed with security boundaries:
- Public schemas NEVER include seller contact info (phone/email).
- Public schemas NEVER include internal financing verification details (notes, admin IDs).
"""

from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


# --- Status Enums ---

class ListingStatus(str, Enum):
    """Database listing status values."""
    DRAFT = "draft"
    PENDING_PAYMENT = "pending_payment"
    PENDING_REVIEW = "pending_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    SOLD = "sold"


class PaymentStatus(str, Enum):
    """Database listing payment status values."""
    UNPAID = "unpaid"
    PENDING_VERIFICATION = "pending_verification"
    PAID = "paid"
    REJECTED = "rejected"


class TransmissionType(str, Enum):
    AUTOMATIC = "automatic"
    MANUAL = "manual"


class FuelType(str, Enum):
    PETROL = "petrol"
    DIESEL = "diesel"
    HYBRID = "hybrid"
    ELECTRIC = "electric"


# --- Public Seller Model ---

class PublicSeller(BaseModel):
    """
    Public seller profile visible on listings.
    SECURITY: Never include seller_phone or seller_email in public views.
    """
    id: Optional[str] = Field(None, description="Seller user ID if registered")
    name: str = Field(..., description="Seller display name")


# --- Public Financing Model ---

class PublicFinancing(BaseModel):
    """
    Public financing terms for an installment car.
    SECURITY: Never include verification_note, verified_by, or verified_at.
    """
    seller_compensation: float = Field(..., ge=0, description="Amount seller expects for installments paid")
    monthly_installment: float = Field(..., ge=0, description="Monthly installment amount")
    remaining_installments: int = Field(..., ge=0, description="Count of remaining monthly installments")
    total_remaining_amount: float = Field(..., ge=0, description="Total remaining financing amount")
    financing_company: str = Field(..., description="Name of the financing company or bank")
    is_verified: bool = Field(default=False, description="Whether financing terms were verified by admin")


# Keep FinancingSummary as alias for backward compatibility
FinancingSummary = PublicFinancing


# --- Listing Image Model ---

class ListingImage(BaseModel):
    """Detailed image record from car_images table."""
    id: Optional[str] = Field(None, description="Image record ID")
    storage_path: str = Field(..., description="Supabase storage path")
    is_primary: bool = Field(default=False, description="Primary thumbnail flag")
    display_order: int = Field(default=0, ge=0, description="Display order sequence")


# --- Listing Base & Response Models ---

class ListingSummary(BaseModel):
    """
    Public listing card / summary representation for browse and search.
    Follows security rules: no private contact or admin verification details.
    """
    id: str
    title_ar: Optional[str] = None
    title_en: Optional[str] = None
    brand: str
    model: str
    year: int
    mileage_km: int
    city: str
    transmission: str
    fuel_type: str
    color: str
    status: str
    images: List[str] = Field(
        default_factory=list,
        description="Storage paths ordered by primary and display_order. In Phase 5 these will resolve to signed URLs."
    )
    financing: PublicFinancing
    seller: PublicSeller
    created_at: datetime


class ListingDetail(ListingSummary):
    """Full listing details for individual car page."""
    updated_at: Optional[datetime] = None


class SellerListingDetail(ListingDetail):
    """Authenticated seller's own listing view including review/rejection note and payment status."""
    status_updated_at: Optional[datetime] = None
    verification_note: Optional[str] = None
    payment_status: str = "unpaid"
    payment_rejection_reason: Optional[str] = None
    payment_transaction_reference: Optional[str] = None
    payment_amount: Optional[float] = None


class SellerListingListResponse(BaseModel):
    """Paginated list of listings owned by the authenticated seller."""
    items: List[SellerListingDetail]
    total: int = Field(..., ge=0)
    page: int = Field(..., ge=1)
    per_page: int = Field(..., ge=1)
    total_pages: int = Field(..., ge=0)


class WhatsAppContactResponse(BaseModel):
    """Generated WhatsApp contact link for an approved listing."""
    available: bool
    whatsapp_url: Optional[str] = None
    message: Optional[str] = None


# Alias for backward compatibility with initial scaffolding
ListingResponse = ListingDetail


class ListingListResponse(BaseModel):
    """Paginated list of approved listings."""
    items: List[ListingSummary]
    total: int = Field(..., ge=0, description="Total number of matching listings")
    page: int = Field(..., ge=1, description="Current page number")
    per_page: int = Field(..., ge=1, description="Number of items per page")
    total_pages: int = Field(..., ge=0, description="Total pages available")


class ListingFilters(BaseModel):
    """Filter parameters for browsing listings."""
    brand: Optional[str] = None
    model: Optional[str] = None
    city: Optional[str] = None
    min_year: Optional[int] = None
    max_year: Optional[int] = None
    transmission: Optional[str] = None
    fuel_type: Optional[str] = None
    min_compensation: Optional[float] = None
    max_compensation: Optional[float] = None
    min_monthly: Optional[float] = None
    max_monthly: Optional[float] = None


# --- Listing Creation (Guest Submission - Phase 2B) ---

class ListingCreate(BaseModel):
    """
    Guest car listing submission payload.
    SECURITY: user_id and status are NOT accepted from the client.
    """
    # Seller information
    seller_name: str = Field(..., min_length=1, max_length=100, description="Seller name")
    seller_phone: str = Field(..., min_length=7, max_length=25, description="Seller phone number")
    seller_email: Optional[str] = Field(
        None,
        pattern=r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$",
        description="Optional seller email"
    )

    # Vehicle information
    brand: str = Field(..., min_length=1, max_length=100, description="Car brand")
    model: str = Field(..., min_length=1, max_length=100, description="Car model")
    year: int = Field(..., ge=2000, le=2030, description="Manufacturing year (minimum 2000)")
    mileage_km: int = Field(..., ge=0, description="Mileage in kilometers")
    transmission: str = Field(..., pattern="^(automatic|manual)$", description="Transmission (automatic or manual)")
    fuel_type: str = Field(..., pattern="^(petrol|diesel|hybrid|electric)$", description="Fuel type")
    color: str = Field(..., min_length=1, max_length=50, description="Car color")
    city: str = Field(..., min_length=1, max_length=100, description="City / governorate")
    title_ar: str = Field(..., min_length=2, max_length=200, description="Listing title in Arabic")
    title_en: str = Field(..., min_length=2, max_length=200, description="Listing title in English")

    # Financing information
    financing_company: str = Field(..., min_length=1, max_length=100, description="Financing company name")
    seller_compensation: float = Field(..., ge=0, description="Seller compensation amount")
    monthly_installment: float = Field(..., gt=0, description="Monthly installment amount (must be positive)")
    remaining_installments: int = Field(..., gt=0, description="Remaining installments count (must be positive integer)")
    total_remaining_amount: float = Field(..., ge=0, description="Total remaining amount")


class ListingCreateResponse(BaseModel):
    """Response returned upon successful guest listing submission."""
    id: str = Field(..., description="Unique ID of the created listing")
    status: str = Field(default="pending_review", description="Initial listing status")
    message: str = Field(default="Listing submitted successfully and is pending review.", description="User status message")
    created_at: datetime = Field(..., description="Timestamp when the listing was created")
    upload_token: Optional[str] = Field(None, description="Stateless HMAC upload authorization token for attaching car images")


# Forward-compatible imports and aliases for inquiries
from app.schemas.inquiries import InquiryCreate, InquiryCreateResponse
InquirySubmit = InquiryCreate
