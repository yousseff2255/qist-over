"""
Qest Awfar Inquiries API Routes

Public endpoints for submitting car listing inquiries.
All endpoints are publicly accessible (no authentication required).
"""

import logging
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Request, status

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.db.supabase import get_supabase_client
from app.schemas.inquiries import InquiryCreate, InquiryCreateResponse
from app.services.inquiries import (
    DatabaseOperationError,
    InquiryService,
    ListingNotApprovedError,
    ListingNotFoundError,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["inquiries"])


def get_inquiry_service(db: Client = Depends(get_supabase_client)) -> InquiryService:
    """Dependency provider for InquiryService."""
    return InquiryService(db)


@router.post(
    "/inquiries",
    response_model=InquiryCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit Listing Inquiry",
    description="Submit an inquiry about an approved car listing as a guest buyer."
)
def submit_inquiry(
    inquiry_data: InquiryCreate,
    request: Request,
    service: InquiryService = Depends(get_inquiry_service),
):
    """
    Submit an inquiry about an approved car listing.
    - Public endpoint (no authentication required).
    - Checks that the referenced listing exists (404 if missing).
    - Checks that the listing is approved (409 if pending, rejected, or sold).
    - Assigns source = 'guest' and status = 'new'.
    - Does not expose buyer contact details in the response.
    """
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    try:
        return service.submit_inquiry(
            data=inquiry_data,
            client_ip=client_ip,
            user_agent=user_agent,
        )
    except ListingNotFoundError as err:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(err),
        )
    except ListingNotApprovedError as err:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot submit inquiry: listing status is '{err.current_status}'. Only approved listings accept inquiries.",
        )
    except DatabaseOperationError as err:
        logger.error("Inquiry submission failed: %s", err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to submit inquiry. Please try again later.",
        )
