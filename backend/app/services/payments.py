"""
Qest Awfar Payment Service — Manual InstaPay Listing Payments

Handles:
- Reading configurable listing fee & InstaPay recipient details from settings.
- Validating and recording seller InstaPay transfer details + optional private receipt screenshot.
- Enforcing strict ownership, duplicate-submission protection, and amount validation.
- Generating private signed URLs for receipt inspection (owner & admin only).
- Admin payment verification (confirm -> moves listing to pending_review; reject -> keeps listing unpublished).
"""

import logging
import uuid
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.config import settings
from app.schemas.images import ALLOWED_CONTENT_TYPES, MAX_FILE_SIZE_BYTES
from app.schemas.listings import ListingStatus, PaymentStatus
from app.schemas.payments import (
    AdminPaymentActionResponse,
    AdminPaymentListResponse,
    AdminPaymentQueueItem,
    PaymentConfigResponse,
    PaymentDetailResponse,
    PaymentSubmitResponse,
)

logger = logging.getLogger(__name__)

MIME_TO_EXTENSION = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


class PaymentListingNotFoundError(Exception):
    pass


class PaymentNotFoundError(Exception):
    pass


class PaymentOwnershipError(Exception):
    pass


class PaymentConflictError(Exception):
    pass


class PaymentValidationError(Exception):
    pass


class PaymentStorageError(Exception):
    pass


class PaymentDatabaseError(Exception):
    pass


class PaymentService:
    def __init__(self, db: Client):
        self.db = db
        self.bucket_name = settings.storage_bucket
        self.signed_url_expiry = settings.signed_url_expiry_seconds

    def get_payment_config(self) -> PaymentConfigResponse:
        name = settings.instapay_recipient_name
        handle = settings.instapay_recipient_handle
        phone = settings.instapay_recipient_phone
        configured = bool(name or handle or phone)
        return PaymentConfigResponse(
            listing_fee_egp=settings.listing_fee_egp,
            currency="EGP",
            payment_method="instapay",
            recipient_name=name,
            recipient_handle=handle,
            recipient_phone=phone,
            instructions_ar=settings.instapay_instructions_ar,
            instructions_en=settings.instapay_instructions_en,
            configured=configured,
        )

    def _sign_receipt_path(self, storage_path: Optional[str]) -> Optional[str]:
        if not storage_path or not isinstance(storage_path, str) or not storage_path.strip():
            return None
        try:
            resp = self.db.storage.from_(self.bucket_name).create_signed_url(
                storage_path, self.signed_url_expiry
            )
            if isinstance(resp, dict):
                return resp.get("signedURL") or resp.get("signed_url") or resp.get("signedUrl")
            data = getattr(resp, "data", None)
            if isinstance(data, dict):
                return data.get("signedURL") or data.get("signed_url") or data.get("signedUrl")
        except Exception as err:
            logger.error("Failed to generate signed URL for payment receipt %s: %s", storage_path, err)
        return None

    def _parse_dt(self, val: Any) -> Optional[datetime]:
        if isinstance(val, datetime):
            return val
        if isinstance(val, str) and val.strip():
            try:
                return datetime.fromisoformat(val.replace("Z", "+00:00"))
            except Exception:
                return None
        return None

    def _map_payment_detail(self, row: Dict[str, Any]) -> PaymentDetailResponse:
        td_raw = row.get("transfer_date")
        if isinstance(td_raw, date) and not isinstance(td_raw, datetime):
            td_val = td_raw
        else:
            td_val = date.fromisoformat(str(td_raw)[:10])

        return PaymentDetailResponse(
            id=str(row["id"]),
            listing_id=str(row["listing_id"]),
            user_id=str(row["user_id"]),
            amount=float(row.get("amount", 0)),
            expected_fee=float(row.get("expected_fee", settings.listing_fee_egp)),
            currency=str(row.get("currency", "EGP")),
            payment_method=str(row.get("payment_method", "instapay")),
            sender_name=str(row.get("sender_name", "")),
            sender_instapay_identifier=str(row.get("sender_instapay_identifier", "")),
            transaction_reference=str(row.get("transaction_reference", "")),
            transfer_date=td_val,
            receipt_url=self._sign_receipt_path(row.get("receipt_storage_path")),
            status=str(row.get("status", PaymentStatus.PENDING_VERIFICATION.value)),
            rejection_reason=row.get("rejection_reason"),
            verified_by=str(row["verified_by"]) if row.get("verified_by") else None,
            verified_at=self._parse_dt(row.get("verified_at")),
            created_at=self._parse_dt(row.get("created_at")) or datetime.now(timezone.utc),
            updated_at=self._parse_dt(row.get("updated_at")),
        )

    def submit_payment(
        self,
        listing_id: str,
        user_id: str,
        sender_name: str,
        sender_instapay_identifier: str,
        transaction_reference: str,
        transfer_date_str: str,
        amount: float,
        receipt_bytes: Optional[bytes] = None,
        receipt_content_type: Optional[str] = None,
    ) -> PaymentSubmitResponse:
        # 1. Verify listing exists & belongs to authenticated seller
        try:
            listing_res = (
                self.db.table("listings")
                .select("id, user_id, status, payment_status")
                .eq("id", listing_id)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to fetch listing %s for payment submission: %s", listing_id, err)
            raise PaymentDatabaseError("Failed to verify listing.")

        rows = listing_res.data or []
        if not rows:
            raise PaymentListingNotFoundError(f"Listing '{listing_id}' not found.")

        listing = rows[0]
        owner_id = listing.get("user_id")
        if not owner_id or str(owner_id) != str(user_id):
            raise PaymentOwnershipError("You are not authorized to submit payment for this listing.")

        listing_status = str(listing.get("status", "")).lower()
        if listing_status not in (
            ListingStatus.DRAFT.value,
            ListingStatus.PENDING_PAYMENT.value,
        ):
            raise PaymentConflictError(
                f"Cannot submit payment for a listing in '{listing_status}' status."
            )

        # 2. Prevent duplicate pending_verification or paid payment submissions
        try:
            existing_res = (
                self.db.table("listing_payments")
                .select("id, status")
                .eq("listing_id", listing_id)
                .order("created_at", desc=True)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to check existing payments for listing %s: %s", listing_id, err)
            raise PaymentDatabaseError("Failed to verify existing payment records.")

        for existing_row in existing_res.data or []:
            st = str(existing_row.get("status", "")).lower()
            if st == PaymentStatus.PAID.value:
                raise PaymentConflictError("Payment has already been verified for this listing.")
            if st == PaymentStatus.PENDING_VERIFICATION.value:
                raise PaymentConflictError(
                    "A payment submission is already awaiting admin verification for this listing."
                )

        # 3. Validate payment details
        clean_sender = sender_name.strip()
        clean_identifier = sender_instapay_identifier.strip()
        clean_ref = transaction_reference.strip()
        if len(clean_sender) < 2:
            raise PaymentValidationError("Sender name is required.")
        if len(clean_identifier) < 3:
            raise PaymentValidationError("Sender InstaPay phone number or identifier is required.")
        if len(clean_ref) < 3:
            raise PaymentValidationError("Transaction reference number is required.")

        try:
            parsed_date = date.fromisoformat(transfer_date_str.strip()[:10])
        except ValueError:
            raise PaymentValidationError("Invalid transfer date format. Expected YYYY-MM-DD.")

        expected_fee = settings.listing_fee_egp
        if float(amount) < expected_fee:
            raise PaymentValidationError(
                f"Payment amount must be at least {expected_fee:.0f} EGP."
            )

        # 4. Validate and upload optional receipt screenshot to private Storage bucket
        receipt_storage_path: Optional[str] = None
        if receipt_bytes is not None and len(receipt_bytes) > 0:
            ct = (receipt_content_type or "").strip().lower()
            if ct not in ALLOWED_CONTENT_TYPES:
                raise PaymentValidationError(
                    f"Unsupported receipt file type '{ct}'. Allowed: JPEG, PNG, WebP."
                )
            if len(receipt_bytes) > MAX_FILE_SIZE_BYTES:
                raise PaymentValidationError("Receipt image exceeds maximum size of 5 MB.")

            ext = MIME_TO_EXTENSION.get(ct, ".jpg")
            receipt_storage_path = f"payment-receipts/{listing_id}/{uuid.uuid4()}{ext}"
            try:
                self.db.storage.from_(self.bucket_name).upload(
                    path=receipt_storage_path,
                    file=receipt_bytes,
                    file_options={
                        "content-type": ct,
                        "cache-control": "3600",
                        "upsert": "false",
                    },
                )
            except Exception as err:
                logger.error("Failed to upload payment receipt for listing %s: %s", listing_id, err)
                raise PaymentStorageError("Failed to upload payment receipt.")

        # 5. Insert payment record + update listing payment_status
        now_iso = datetime.now(timezone.utc).isoformat()
        payment_payload = {
            "listing_id": listing_id,
            "user_id": str(user_id),
            "amount": float(amount),
            "expected_fee": float(expected_fee),
            "currency": "EGP",
            "payment_method": "instapay",
            "sender_name": clean_sender,
            "sender_instapay_identifier": clean_identifier,
            "transaction_reference": clean_ref,
            "transfer_date": parsed_date.isoformat(),
            "receipt_storage_path": receipt_storage_path,
            "status": PaymentStatus.PENDING_VERIFICATION.value,
        }

        try:
            insert_res = self.db.table("listing_payments").insert(payment_payload).execute()
            if not insert_res.data:
                raise PaymentDatabaseError("Database returned no data after creating payment.")
            created_payment = insert_res.data[0]
        except Exception as err:
            if receipt_storage_path:
                try:
                    self.db.storage.from_(self.bucket_name).remove([receipt_storage_path])
                except Exception:
                    pass
            logger.error("Failed to insert payment record for listing %s: %s", listing_id, err)
            raise PaymentDatabaseError("Failed to store payment submission.")

        try:
            self.db.table("listings").update({
                "status": ListingStatus.PENDING_PAYMENT.value,
                "payment_status": PaymentStatus.PENDING_VERIFICATION.value,
                "status_updated_at": now_iso,
            }).eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to update listing payment_status for %s: %s", listing_id, err)
            raise PaymentDatabaseError("Failed to update listing payment state.")

        return PaymentSubmitResponse(
            payment_id=str(created_payment["id"]),
            listing_id=listing_id,
            payment_status=PaymentStatus.PENDING_VERIFICATION.value,
            listing_status=ListingStatus.PENDING_PAYMENT.value,
            message="Payment details submitted and awaiting admin verification.",
            created_at=self._parse_dt(created_payment.get("created_at")) or datetime.now(timezone.utc),
        )

    def get_listing_payment_for_owner(
        self, listing_id: str, user_id: str
    ) -> Optional[PaymentDetailResponse]:
        try:
            listing_res = (
                self.db.table("listings")
                .select("id, user_id")
                .eq("id", listing_id)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to check listing ownership for payment: %s", err)
            raise PaymentDatabaseError("Failed to verify listing.")

        l_rows = listing_res.data or []
        if not l_rows:
            raise PaymentListingNotFoundError(f"Listing '{listing_id}' not found.")

        if str(l_rows[0].get("user_id")) != str(user_id):
            raise PaymentOwnershipError("Not authorized to access this listing's payment.")

        p_res = (
            self.db.table("listing_payments")
            .select("*")
            .eq("listing_id", listing_id)
            .order("created_at", desc=True)
            .range(0, 0)
            .execute()
        )
        p_rows = p_res.data or []
        if not p_rows:
            return None
        return self._map_payment_detail(p_rows[0])

    def get_admin_payments(
        self,
        status_filter: Optional[str] = None,
        page: int = 1,
        per_page: int = 20,
    ) -> AdminPaymentListResponse:
        start_offset = (page - 1) * per_page
        end_offset = start_offset + per_page - 1

        try:
            query = (
                self.db.table("listing_payments")
                .select(
                    "*, listings(id, title_ar, title_en, brand, model, year, status, seller_name, seller_phone, seller_email)",
                    count="exact",
                )
                .order("created_at", desc=True)
                .range(start_offset, end_offset)
            )
            if status_filter and status_filter != "all":
                query = query.eq("status", status_filter)
            res = query.execute()
        except Exception as err:
            logger.error("Failed to fetch admin payments: %s", err)
            raise PaymentDatabaseError("Failed to retrieve payment records.")

        total_count = res.count if res.count is not None else 0
        items: List[AdminPaymentQueueItem] = []
        for row in res.data or []:
            listing_raw = row.get("listings")
            if isinstance(listing_raw, list):
                listing_raw = listing_raw[0] if listing_raw else {}
            elif not isinstance(listing_raw, dict):
                listing_raw = {}

            items.append(
                AdminPaymentQueueItem(
                    payment=self._map_payment_detail(row),
                    listing_title_ar=listing_raw.get("title_ar"),
                    listing_title_en=listing_raw.get("title_en"),
                    brand=str(listing_raw.get("brand", "")),
                    model=str(listing_raw.get("model", "")),
                    year=int(listing_raw.get("year", 0)),
                    listing_status=str(listing_raw.get("status", "")),
                    seller_name=str(listing_raw.get("seller_name", "")),
                    seller_phone=listing_raw.get("seller_phone"),
                    seller_email=listing_raw.get("seller_email"),
                )
            )

        total_pages = (total_count + per_page - 1) // per_page if total_count > 0 else 0
        return AdminPaymentListResponse(
            items=items,
            total=total_count,
            page=page,
            per_page=per_page,
            total_pages=total_pages,
        )

    def get_admin_listing_payment(self, listing_id: str) -> Optional[PaymentDetailResponse]:
        try:
            p_res = (
                self.db.table("listing_payments")
                .select("*")
                .eq("listing_id", listing_id)
                .order("created_at", desc=True)
                .range(0, 0)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to fetch admin payment for listing %s: %s", listing_id, err)
            raise PaymentDatabaseError("Failed to retrieve payment record.")

        rows = p_res.data or []
        if not rows:
            return None
        return self._map_payment_detail(rows[0])

    def confirm_payment(
        self, listing_id: str, admin_id: str
    ) -> AdminPaymentActionResponse:
        try:
            p_res = (
                self.db.table("listing_payments")
                .select("*")
                .eq("listing_id", listing_id)
                .order("created_at", desc=True)
                .range(0, 0)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to fetch payment for confirmation (%s): %s", listing_id, err)
            raise PaymentDatabaseError("Failed to fetch payment record.")

        rows = p_res.data or []
        if not rows:
            raise PaymentNotFoundError(f"No payment submission found for listing '{listing_id}'.")

        payment = rows[0]
        payment_id = str(payment["id"])
        curr_status = str(payment.get("status", "")).lower()
        if curr_status != PaymentStatus.PENDING_VERIFICATION.value:
            raise PaymentConflictError(
                f"Cannot confirm payment in status '{curr_status}'. Only 'pending_verification' payments can be confirmed."
            )

        now_dt = datetime.now(timezone.utc)
        now_iso = now_dt.isoformat()

        try:
            self.db.table("listing_payments").update({
                "status": PaymentStatus.PAID.value,
                "verified_by": admin_id,
                "verified_at": now_iso,
                "rejection_reason": None,
                "updated_at": now_iso,
            }).eq("id", payment_id).execute()

            self.db.table("listings").update({
                "payment_status": PaymentStatus.PAID.value,
                "status": ListingStatus.PENDING_REVIEW.value,
                "status_updated_at": now_iso,
            }).eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to confirm payment %s: %s", payment_id, err)
            raise PaymentDatabaseError("Failed to update payment confirmation status.")

        return AdminPaymentActionResponse(
            payment_id=payment_id,
            listing_id=listing_id,
            payment_status=PaymentStatus.PAID.value,
            listing_status=ListingStatus.PENDING_REVIEW.value,
            message="Payment confirmed. Listing moved to pending review queue.",
            verified_at=now_dt,
        )

    def reject_payment(
        self, listing_id: str, admin_id: str, rejection_reason: str
    ) -> AdminPaymentActionResponse:
        clean_reason = rejection_reason.strip()
        if not clean_reason:
            raise PaymentValidationError("Rejection reason is required.")

        try:
            p_res = (
                self.db.table("listing_payments")
                .select("*")
                .eq("listing_id", listing_id)
                .order("created_at", desc=True)
                .range(0, 0)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to fetch payment for rejection (%s): %s", listing_id, err)
            raise PaymentDatabaseError("Failed to fetch payment record.")

        rows = p_res.data or []
        if not rows:
            raise PaymentNotFoundError(f"No payment submission found for listing '{listing_id}'.")

        payment = rows[0]
        payment_id = str(payment["id"])
        curr_status = str(payment.get("status", "")).lower()
        if curr_status != PaymentStatus.PENDING_VERIFICATION.value:
            raise PaymentConflictError(
                f"Cannot reject payment in status '{curr_status}'. Only 'pending_verification' payments can be rejected."
            )

        now_dt = datetime.now(timezone.utc)
        now_iso = now_dt.isoformat()

        try:
            self.db.table("listing_payments").update({
                "status": PaymentStatus.REJECTED.value,
                "rejection_reason": clean_reason,
                "verified_by": admin_id,
                "verified_at": now_iso,
                "updated_at": now_iso,
            }).eq("id", payment_id).execute()

            self.db.table("listings").update({
                "payment_status": PaymentStatus.REJECTED.value,
                "status": ListingStatus.PENDING_PAYMENT.value,
                "status_updated_at": now_iso,
            }).eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to reject payment %s: %s", payment_id, err)
            raise PaymentDatabaseError("Failed to update payment rejection status.")

        return AdminPaymentActionResponse(
            payment_id=payment_id,
            listing_id=listing_id,
            payment_status=PaymentStatus.REJECTED.value,
            listing_status=ListingStatus.PENDING_PAYMENT.value,
            message="Payment rejected. Listing remains unpublished until corrected payment is verified.",
            verified_at=now_dt,
            rejection_reason=clean_reason,
        )
