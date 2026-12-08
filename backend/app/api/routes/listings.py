"""
Qest Awfar Listings API Routes

Public endpoints for browsing approved listings and viewing details.
All endpoints in this router are publicly accessible (no authentication required).
"""

import logging
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.params import Param

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.listings import (
    ListingCreate,
    ListingCreateResponse,
    ListingDetail,
    ListingFilters,
    ListingListResponse,
    ListingResponse,
    SellerListingDetail,
    SellerListingListResponse,
    WhatsAppContactResponse,
)
from app.services.listings import (
    DataIntegrityError,
    DatabaseOperationError,
    ListingService,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["listings"])


def get_listing_service(db: Client = Depends(get_supabase_client)) -> ListingService:
    """Dependency provider for ListingService."""
    return ListingService(db)


# ==========================================
# Public: Browse Approved Listings
# ==========================================

@router.get(
    "/listings",
    response_model=ListingListResponse,
    summary="Browse Approved Listings",
    description="Retrieve a paginated list of approved car listings with optional vehicle and financing filters."
)
def browse_listings(
    brand: Optional[str] = Query(None, description="Filter by brand"),
    model: Optional[str] = Query(None, description="Filter by model"),
    city: Optional[str] = Query(None, description="Filter by city"),
    min_year: Optional[int] = Query(None, ge=1990, le=2030, description="Minimum manufacturing year"),
    max_year: Optional[int] = Query(None, ge=1990, le=2030, description="Maximum manufacturing year"),
    transmission: Optional[str] = Query(None, description="Filter by transmission (automatic/manual)"),
    fuel_type: Optional[str] = Query(None, description="Filter by fuel type (petrol/diesel/hybrid/electric)"),
    min_compensation: Optional[float] = Query(None, ge=0, description="Minimum seller compensation"),
    max_compensation: Optional[float] = Query(None, ge=0, description="Maximum seller compensation"),
    min_monthly: Optional[float] = Query(None, ge=0, description="Minimum monthly installment"),
    max_monthly: Optional[float] = Query(None, ge=0, description="Maximum monthly installment"),
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(12, ge=1, le=100, description="Items per page"),
    service: ListingService = Depends(get_listing_service),
):
    """
    Browse approved listings.
    
    Returns only listings with status = approved.
    Never exposes seller contact info or internal verification records.
    """
    def _val(v):
        return None if isinstance(v, Param) else v

    filters = ListingFilters(
        brand=_val(brand),
        model=_val(model),
        city=_val(city),
        min_year=_val(min_year),
        max_year=_val(max_year),
        transmission=_val(transmission),
        fuel_type=_val(fuel_type),
        min_compensation=_val(min_compensation),
        max_compensation=_val(max_compensation),
        min_monthly=_val(min_monthly),
        max_monthly=_val(max_monthly),
    )
    p = 1 if isinstance(page, Param) else page
    pp = 12 if isinstance(per_page, Param) else per_page
    return service.get_approved_listings(filters=filters, page=p, per_page=pp)


# ==========================================
# Public: View Listing Details
# ==========================================

@router.get(
    "/listings/{listing_id}",
    response_model=ListingDetail,
    summary="View Listing Details",
    description="Retrieve details of a single approved car listing by ID."
)
def view_listing(
    listing_id: str,
    service: ListingService = Depends(get_listing_service),
):
    """
    View listing details.
    
    Only approved listings are accessible through public endpoints.
    Returns 404 if listing does not exist or is not approved.
    Returns 500 if the listing has data integrity issues (e.g. missing financing).
    """
    try:
        listing = service.get_listing_by_id(listing_id)
    except DataIntegrityError as err:
        logger.critical("Data integrity error for listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Data integrity issue: listing record is incomplete."
        )

    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found"
        )

    return listing


# ==========================================
# Public: Get WhatsApp Contact URL (Approved Only)
# ==========================================

@router.get(
    "/listings/{listing_id}/whatsapp",
    response_model=WhatsAppContactResponse,
    summary="Get Seller WhatsApp Contact Link",
    description="Generate a prefilled WhatsApp contact link for an approved listing without exposing raw private seller records for unapproved listings."
)
def get_listing_whatsapp_contact(
    listing_id: str,
    lang: str = Query("ar", pattern="^(ar|en)$", description="Preferred message language (ar or en)"),
    service: ListingService = Depends(get_listing_service),
):
    """Return a normalized WhatsApp wa.me link for an approved listing."""
    lang_val = "ar" if isinstance(lang, Param) else lang
    contact = service.get_whatsapp_contact(listing_id=listing_id, lang=lang_val)
    if contact is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found",
        )
    return contact


# ==========================================
# Authenticated Seller: My Listings
# ==========================================

@router.get(
    "/my-listings",
    response_model=SellerListingListResponse,
    summary="Get Authenticated Seller Listings",
    description="Retrieve all listings owned by the currently authenticated seller across all statuses."
)
def get_my_listings(
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(20, ge=1, le=100, description="Items per page"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ListingService = Depends(get_listing_service),
):
    """Retrieve listings belonging strictly to the authenticated user."""
    p = 1 if isinstance(page, Param) else page
    pp = 20 if isinstance(per_page, Param) else per_page
    try:
        return service.get_my_listings(user_id=current_user.id, page=p, per_page=pp)
    except DatabaseOperationError as err:
        logger.error("Failed to fetch seller listings for %s: %s", current_user.id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve your listings.",
        )


@router.get(
    "/my-listings/{listing_id}",
    response_model=SellerListingDetail,
    summary="Get Single Authenticated Seller Listing",
    description="Retrieve details for a single listing owned by the currently authenticated seller."
)
def get_my_listing_detail(
    listing_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ListingService = Depends(get_listing_service),
):
    """Retrieve a single listing owned by the authenticated user."""
    try:
        listing = service.get_my_listing_by_id(listing_id=listing_id, user_id=current_user.id)
    except DataIntegrityError as err:
        logger.critical("Data integrity error for seller listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Data integrity issue: listing record is incomplete.",
        )
    except DatabaseOperationError as err:
        logger.error("Failed to fetch seller listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve listing.",
        )

    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found",
        )
    return listing


# ==========================================
# Authenticated Seller: Submit Listing
# ==========================================

@router.post(
    "/listings",
    response_model=ListingCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit Listing (Authenticated Seller)",
    description="Submit a new car listing with financing terms. Requires Supabase authentication; starts in 'pending_review' status."
)
def submit_listing(
    listing_data: ListingCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: ListingService = Depends(get_listing_service),
):
    """
    Submit a new listing (authenticated seller submission).

    - Requires a valid Supabase Auth Bearer token.
    - user_id is automatically bound to current_user.id from the verified token.
    - status is automatically set to pending_review.
    - Creates the corresponding financing record.
    - Employs compensating rollback if financing creation fails.
    """
    try:
        return service.create_listing(listing_data, user_id=current_user.id)
    except DatabaseOperationError as err:
        logger.error("Listing creation failed for user %s: %s", current_user.id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to submit listing. Please try again later."
        )
