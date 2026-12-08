"""
Qest Awfar Seller Payment API Routes — Manual InstaPay Listing Payments
"""

import logging
from typing import Any, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.params import Param

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_client
from app.schemas.payments import (
    PaymentConfigResponse,
    PaymentDetailResponse,
    PaymentSubmitResponse,
)
from app.services.payments import (
    PaymentConflictError,
    PaymentDatabaseError,
    PaymentListingNotFoundError,
    PaymentOwnershipError,
    PaymentService,
    PaymentStorageError,
    PaymentValidationError,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["payments"])


def get_payment_service(db: Client = Depends(get_supabase_client)) -> PaymentService:
    return PaymentService(db)


@router.get(
    "/payments/config",
    response_model=PaymentConfigResponse,
    summary="Get Manual InstaPay Payment Configuration",
    description="Retrieve the current listing fee and InstaPay recipient transfer instructions.",
)
def get_payment_config(service: PaymentService = Depends(get_payment_service)):
    return service.get_payment_config()


@router.post(
    "/listings/{listing_id}/payment",
    response_model=PaymentSubmitResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit Manual InstaPay Payment Details",
    description="Submit InstaPay transfer details and optional receipt screenshot for an owned listing.",
)
def submit_listing_payment(
    listing_id: str,
    sender_name: str = Form(..., description="Sender's full name"),
    sender_instapay_identifier: str = Form(..., description="Sender's InstaPay phone or IPA handle"),
    transaction_reference: str = Form(..., description="InstaPay transaction reference number"),
    transfer_date: str = Form(..., description="Transfer date (YYYY-MM-DD)"),
    amount: float = Form(..., description="Transferred amount in EGP"),
    receipt: Optional[UploadFile] = File(None, description="Optional payment receipt screenshot"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: PaymentService = Depends(get_payment_service),
):
    receipt_file = None if isinstance(receipt, Param) else receipt
    receipt_bytes: Optional[bytes] = None
    receipt_content_type: Optional[str] = None

    if receipt_file is not None and getattr(receipt_file, "filename", None):
        try:
            receipt_bytes = receipt_file.file.read()
            receipt_content_type = receipt_file.content_type
        except Exception as err:
            logger.error("Failed to read uploaded receipt file: %s", err)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to read receipt file.",
            )

    try:
        return service.submit_payment(
            listing_id=listing_id,
            user_id=current_user.id,
            sender_name=sender_name,
            sender_instapay_identifier=sender_instapay_identifier,
            transaction_reference=transaction_reference,
            transfer_date_str=transfer_date,
            amount=amount,
            receipt_bytes=receipt_bytes,
            receipt_content_type=receipt_content_type,
        )
    except PaymentListingNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except PaymentOwnershipError as err:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(err))
    except PaymentConflictError as err:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(err))
    except PaymentValidationError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err))
    except (PaymentStorageError, PaymentDatabaseError) as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))


@router.get(
    "/listings/{listing_id}/payment",
    response_model=Optional[PaymentDetailResponse],
    summary="Get Own Listing Payment Status",
    description="Retrieve the latest payment submission and status for a listing owned by the authenticated seller.",
)
def get_own_listing_payment(
    listing_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    service: PaymentService = Depends(get_payment_service),
):
    try:
        return service.get_listing_payment_for_owner(
            listing_id=listing_id, user_id=current_user.id
        )
    except PaymentListingNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except PaymentOwnershipError as err:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(err))
    except PaymentDatabaseError as err:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(err))
