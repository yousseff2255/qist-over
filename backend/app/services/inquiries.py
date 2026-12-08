"""
Qest Awfar Inquiries Service

Encapsulates business logic for buyer inquiry submissions:
- Verifies that the referenced listing exists and has status = approved.
- Rejects inquiries for pending, rejected, or sold listings (HTTP 409).
- Assigns server-controlled values: source = 'guest', status = 'new'.
- Maps client inputs (buyer_name, buyer_phone, buyer_email) to database columns
  (guest_name, guest_phone, guest_email).
"""

import logging
from datetime import datetime, timezone
from typing import Any, Optional

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.schemas.inquiries import InquiryCreate, InquiryCreateResponse
from app.schemas.listings import ListingStatus

logger = logging.getLogger(__name__)


class ListingNotFoundError(Exception):
    """Raised when the target listing does not exist."""
    pass


class ListingNotApprovedError(Exception):
    """Raised when the target listing exists but is not in approved status."""
    def __init__(self, message: str, current_status: str):
        super().__init__(message)
        self.current_status = current_status


class DatabaseOperationError(Exception):
    """Raised when a database query or insert operation fails."""
    pass


class InquiryService:
    def __init__(self, db: Client):
        self.db = db

    def submit_inquiry(
        self,
        data: InquiryCreate,
        client_ip: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> InquiryCreateResponse:
        """
        Validate listing availability and persist a new buyer inquiry.
        """
        listing_uuid_str = str(data.listing_id)

        # Step 1: Verify target listing existence and approval status
        try:
            listing_res = (
                self.db.table("listings")
                .select("id, status")
                .eq("id", listing_uuid_str)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to query listing for inquiry validation: %s", err)
            raise DatabaseOperationError("Failed to verify listing availability.")

        rows = listing_res.data or []
        if not rows:
            logger.info("Inquiry rejected: listing %s not found.", listing_uuid_str)
            raise ListingNotFoundError(f"Listing with id '{listing_uuid_str}' was not found.")

        listing_record = rows[0]
        current_status = listing_record.get("status")

        if current_status != ListingStatus.APPROVED.value:
            logger.warning(
                "Inquiry rejected for listing %s: status is '%s', not 'approved'.",
                listing_uuid_str,
                current_status,
            )
            raise ListingNotApprovedError(
                f"Inquiries can only be submitted for approved listings. Current status: '{current_status}'.",
                current_status=current_status,
            )

        # Step 2: Build inquiry payload with server-enforced attributes
        inquiry_payload = {
            "listing_id": listing_uuid_str,
            "source": "guest",
            "status": "new",
            "guest_name": data.buyer_name.strip(),
            "guest_phone": data.buyer_phone.strip(),
            "guest_email": data.buyer_email.strip().lower() if data.buyer_email else None,
            "message": data.message.strip(),
            "authenticated_user_id": None,
            "ip_address": client_ip,
            "user_agent": user_agent,
        }

        # Step 3: Insert into Supabase inquiries table
        try:
            insert_res = self.db.table("inquiries").insert(inquiry_payload).execute()
            if not insert_res.data:
                raise DatabaseOperationError("Database returned no data after creating inquiry.")
            created_inquiry = insert_res.data[0]
        except Exception as err:
            logger.error("Failed to insert inquiry into database: %s", err)
            raise DatabaseOperationError("Failed to store inquiry record.")

        created_at_val = created_inquiry.get("created_at")
        if isinstance(created_at_val, str):
            try:
                created_at_dt = datetime.fromisoformat(created_at_val.replace("Z", "+00:00"))
            except Exception:
                created_at_dt = datetime.now(timezone.utc)
        elif isinstance(created_at_val, datetime):
            created_at_dt = created_at_val
        else:
            created_at_dt = datetime.now(timezone.utc)

        return InquiryCreateResponse(
            id=str(created_inquiry["id"]),
            listing_id=str(created_inquiry["listing_id"]),
            status=str(created_inquiry.get("status", "new")),
            message="Inquiry submitted successfully.",
            created_at=created_at_dt,
        )
