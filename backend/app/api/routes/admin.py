"""
Qest Awfar Admin API Routes

Restricted administrative endpoints for reviewing, approving, and rejecting listings.
SECURITY: Strictly protected by the require_admin dependency.
"""

import logging
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.params import Param

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.security import AuthenticatedUser, require_admin
from app.db.supabase import get_supabase_client
from app.schemas.admin import (
    AdminActionResponse,
    AdminApproveRequest,
    AdminListingDetail,
    AdminListingListResponse,
    AdminRejectRequest,
    AdminRemoveRequest,
    AdminStatsResponse,
)
from app.schemas.listings import ListingStatus
from app.schemas.payments import (
    AdminPaymentActionResponse,
    AdminPaymentListResponse,
    AdminPaymentRejectRequest,
    PaymentDetailResponse,
)
from app.services.admin import (
    AdminListingService,
    DatabaseOperationError,
    InvalidStateTransitionError,
    ListingNotFoundError,
)
from app.services.payments import (
    PaymentConflictError,
    PaymentDatabaseError,
    PaymentNotFoundError,
    PaymentService,
    PaymentValidationError,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin"])


def get_admin_service(db: Client = Depends(get_supabase_client)) -> AdminListingService:
    """Dependency provider for AdminListingService."""
    return AdminListingService(db)


def get_admin_payment_service(db: Client = Depends(get_supabase_client)) -> PaymentService:
    """Dependency provider for PaymentService in admin routes."""
    return PaymentService(db)


# ==========================================
# Admin: Verify Admin Identity (Frontend Auth Probe)
# ==========================================

@router.get(
    "/me",
    summary="Verify Admin Identity",
    description="Returns the authenticated admin's ID and role. Used by the frontend to verify admin status after login. Returns 403 if the user is authenticated but not an admin.",
)
def verify_admin_identity(
    admin_user: AuthenticatedUser = Depends(require_admin),
):
    """
    Frontend auth probe: confirms the caller is a valid admin.

    The backend queries public.users with the service-role key (which bypasses RLS),
    so this correctly reflects the authoritative role regardless of RLS policies.
    Returns 403 Forbidden if the user is authenticated but not an admin.
    """
    return {
        "id": admin_user.id,
        "role": admin_user.role,
        "is_admin": admin_user.is_admin,
    }


# ==========================================
# Admin: List Pending Listings
# ==========================================

@router.get(
    "/listings",
    response_model=AdminListingListResponse,
    summary="List Admin Listings",
    description="Retrieve paginated listings for admin moderation. Defaults to 'pending_review'; pass status=all or a specific status to filter."
)
def list_pending_listings(
    page: int = Query(1, ge=1, description="Page number"),
    per_page: int = Query(12, ge=1, le=100, description="Items per page"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (pending_review, approved, rejected, sold, or all)"),
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: AdminListingService = Depends(get_admin_service),
):
    """List listings for admin moderation."""
    status_val = None if isinstance(status_filter, Param) else status_filter
    try:
        if status_val is None:
            return service.get_pending_listings(page=page, per_page=per_page)
        normalized = status_val.strip().lower()
        if normalized == "all":
            return service.get_listings(page=page, per_page=per_page, status_filter=None)
        try:
            parsed_status = ListingStatus(normalized)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid status filter '{status_val}'. Allowed: pending_review, approved, rejected, sold, all.",
            )
        return service.get_listings(page=page, per_page=per_page, status_filter=parsed_status)
    except HTTPException:
        raise
    except DatabaseOperationError as err:
        logger.error("Failed to list admin listings: %s", err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve pending listings."
        )


@router.get(
    "/stats",
    response_model=AdminStatsResponse,
    summary="Admin Dashboard Statistics",
    description="Retrieve aggregated counts of listings across all statuses."
)
def get_admin_stats(
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: AdminListingService = Depends(get_admin_service),
):
    """Return accurate listing counts by database status."""
    try:
        return service.get_stats()
    except DatabaseOperationError as err:
        logger.error("Failed to retrieve admin stats: %s", err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve admin statistics.",
        )


# ==========================================
# Admin: Get Listing Details
# ==========================================

@router.get(
    "/listings/{listing_id}",
    response_model=AdminListingDetail,
    summary="Get Listing Review Details",
    description="Retrieve complete review details for any listing, including seller contact and financing info."
)
def get_listing_review_details(
    listing_id: str,
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: AdminListingService = Depends(get_admin_service),
):
    """Retrieve complete details for a single listing by ID for admin review."""
    try:
        listing = service.get_listing_detail(listing_id)
    except DatabaseOperationError as err:
        logger.error("Failed to get admin listing detail for %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve listing details."
        )

    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found."
        )

    return listing


# ==========================================
# Admin: Approve Listing
# ==========================================

@router.post(
    "/listings/{listing_id}/approve",
    response_model=AdminActionResponse,
    summary="Approve Listing",
    description="Approve a listing. Sets status to 'approved' and financings.is_verified to True."
)
def approve_listing(
    listing_id: str,
    payload: Optional[AdminApproveRequest] = None,
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: AdminListingService = Depends(get_admin_service),
):
    """Approve a car listing."""
    note = payload.verification_note if payload else None
    try:
        return service.approve_listing(
            listing_id=listing_id,
            admin_id=admin_user.id,
            note=note,
        )
    except ListingNotFoundError as err:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(err),
        )
    except InvalidStateTransitionError as err:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(err),
        )
    except DatabaseOperationError as err:
        logger.error("Failed to approve listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to approve listing."
        )


# ==========================================
# Admin: Reject Listing
# ==========================================

@router.post(
    "/listings/{listing_id}/reject",
    response_model=AdminActionResponse,
    summary="Reject Listing",
    description="Reject a listing with a mandatory non-empty reason."
)
def reject_listing(
    listing_id: str,
    payload: AdminRejectRequest,
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: AdminListingService = Depends(get_admin_service),
):
    """Reject a car listing with an explanation."""
    try:
        return service.reject_listing(
            listing_id=listing_id,
            admin_id=admin_user.id,
            rejection_reason=payload.rejection_reason,
        )
    except ListingNotFoundError as err:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(err),
        )
    except InvalidStateTransitionError as err:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(err),
        )
    except DatabaseOperationError as err:
        logger.error("Failed to reject listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to reject listing."
        )


# ==========================================
# Admin: Remove Approved Listing From Marketplace
# ==========================================

@router.post(
    "/listings/{listing_id}/remove",
    response_model=AdminActionResponse,
    summary="Remove Approved Listing From Marketplace",
    description="Unpublish/remove an approved listing from the public marketplace with an explicit moderation reason."
)
def remove_approved_listing(
    listing_id: str,
    payload: AdminRemoveRequest,
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: AdminListingService = Depends(get_admin_service),
):
    """Remove an already-approved listing from the marketplace."""
    try:
        return service.remove_approved_listing(
            listing_id=listing_id,
            admin_id=admin_user.id,
            reason=payload.reason,
        )
    except ListingNotFoundError as err:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(err),
        )
    except InvalidStateTransitionError as err:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(err),
        )
    except DatabaseOperationError as err:
        logger.error("Failed to remove approved listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to remove listing from marketplace.",
        )


# ==========================================
# Admin: Manual InstaPay Payment Verification
# ==========================================

@router.get(
    "/payments",
    response_model=AdminPaymentListResponse,
    summary="List Submitted Listing Payments (Admin)",
    description="Retrieve listing payments for admin inspection (filterable by status).",
)
def list_admin_payments(
    status_filter: Optional[str] = Query("pending_verification", alias="status"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    admin_user: AuthenticatedUser = Depends(require_admin),
    payment_service: PaymentService = Depends(get_admin_payment_service),
):
    st = "pending_verification" if isinstance(status_filter, Param) else status_filter
    p = 1 if isinstance(page, Param) else page
    pp = 20 if isinstance(per_page, Param) else per_page
    try:
        return payment_service.get_admin_payments(status_filter=st, page=p, per_page=pp)
    except PaymentDatabaseError as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))


@router.get(
    "/listings/{listing_id}/payment",
    response_model=Optional[PaymentDetailResponse],
    summary="Get Listing Payment Details (Admin)",
    description="Retrieve payment details and signed receipt URL for a listing.",
)
def get_admin_listing_payment(
    listing_id: str,
    admin_user: AuthenticatedUser = Depends(require_admin),
    payment_service: PaymentService = Depends(get_admin_payment_service),
):
    try:
        return payment_service.get_admin_listing_payment(listing_id=listing_id)
    except PaymentDatabaseError as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))


@router.post(
    "/listings/{listing_id}/payment/confirm",
    response_model=AdminPaymentActionResponse,
    summary="Confirm Listing Payment (Admin)",
    description="Mark payment as 'paid' and move listing into 'pending_review' approval queue.",
)
def confirm_listing_payment(
    listing_id: str,
    admin_user: AuthenticatedUser = Depends(require_admin),
    payment_service: PaymentService = Depends(get_admin_payment_service),
):
    try:
        return payment_service.confirm_payment(listing_id=listing_id, admin_id=admin_user.id)
    except PaymentNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except PaymentConflictError as err:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(err))
    except PaymentDatabaseError as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))


@router.post(
    "/listings/{listing_id}/payment/reject",
    response_model=AdminPaymentActionResponse,
    summary="Reject Listing Payment (Admin)",
    description="Reject submitted payment with a mandatory reason and keep listing unpublished.",
)
def reject_listing_payment(
    listing_id: str,
    payload: AdminPaymentRejectRequest,
    admin_user: AuthenticatedUser = Depends(require_admin),
    payment_service: PaymentService = Depends(get_admin_payment_service),
):
    try:
        return payment_service.reject_payment(
            listing_id=listing_id,
            admin_id=admin_user.id,
            rejection_reason=payload.rejection_reason,
        )
    except PaymentNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except PaymentConflictError as err:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(err))
    except PaymentValidationError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err))
    except PaymentDatabaseError as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))
