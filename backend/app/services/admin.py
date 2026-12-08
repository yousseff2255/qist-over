"""
Qest Awfar Admin Listing Service

Business logic for administrative review of car listings:
- Browsing pending_review listings with full seller contact info.
- Viewing complete review details for any listing.
- Approving listings (setting status='approved', financings.is_verified=True).
- Rejecting listings with mandatory non-empty reason (setting status='rejected',
  storing reason in financings.verification_note).
- State-transition protection: sold listings can never be approved or rejected.
- Phase 5: Admin image responses return signed URLs from the private bucket.
"""

import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.config import settings
from app.schemas.admin import (
    AdminActionResponse,
    AdminFinancingInfo,
    AdminListingDetail,
    AdminListingListResponse,
    AdminSellerInfo,
    AdminStatsResponse,
)
from app.schemas.listings import ListingStatus

logger = logging.getLogger(__name__)

ADMIN_LISTING_PROJECTION = (
    "id, user_id, status, payment_status, seller_name, seller_phone, seller_email, brand, model, "
    "year, mileage_km, city, transmission, fuel_type, color, title_ar, title_en, "
    "created_at, updated_at, status_updated_at, "
    "financings(id, listing_id, financing_company, seller_compensation, monthly_installment, "
    "remaining_installments, total_remaining_amount, is_verified, verification_note, "
    "verified_by, verified_at, created_at, updated_at), "
    "car_images(id, listing_id, storage_path, is_primary, display_order)"
)


class ListingNotFoundError(Exception):
    """Raised when the target listing is not found in the database."""
    pass


class InvalidStateTransitionError(Exception):
    """Raised when an invalid state transition is attempted (e.g. approving a sold listing)."""
    pass


class DatabaseOperationError(Exception):
    """Raised when a database query or update fails."""
    pass


class AdminListingService:
    def __init__(self, db: Client):
        self.db = db

    def _extract_financing(self, raw_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        financings_raw = raw_data.get("financings")
        if isinstance(financings_raw, list):
            return financings_raw[0] if financings_raw else None
        elif isinstance(financings_raw, dict):
            return financings_raw
        return None

    def _extract_images(self, raw_data: Dict[str, Any]) -> List[str]:
        """
        Extract, validate, and sort images. Returns signed URLs for admin review.
        Falls back to raw storage paths if signed URL generation fails.
        """
        raw_images = raw_data.get("car_images") or []
        if not isinstance(raw_images, list):
            return []
        valid_images = [
            img for img in raw_images
            if isinstance(img, dict) and isinstance(img.get("storage_path"), str) and img.get("storage_path").strip()
        ]

        def sort_key(img: Dict[str, Any]) -> Tuple[int, int]:
            is_primary_val = 0 if img.get("is_primary") is True else 1
            try:
                disp_order = int(img.get("display_order", 0))
            except (ValueError, TypeError):
                disp_order = 0
            return (is_primary_val, disp_order)

        sorted_images = sorted(valid_images, key=sort_key)
        storage_paths = [img["storage_path"] for img in sorted_images]

        # Phase 5: Generate signed URLs for admin review
        if storage_paths:
            try:
                bucket_name = settings.storage_bucket
                expiry = settings.signed_url_expiry_seconds
                url_response = self.db.storage.from_(bucket_name).create_signed_urls(
                    storage_paths, expiry
                )
                url_items = url_response if isinstance(url_response, list) else getattr(url_response, "data", url_response)
                if isinstance(url_items, list):
                    signed = []
                    for idx, item in enumerate(url_items):
                        if isinstance(item, dict):
                            url = (
                                item.get("signedURL")
                                or item.get("signed_url")
                                or item.get("signedUrl", "")
                            )
                            if url and isinstance(url, str):
                                signed.append(url)
                                continue
                        logger.error(
                            "Failed to generate admin signed URL for path: %s",
                            storage_paths[idx] if idx < len(storage_paths) else "unknown"
                        )
                    return signed
                logger.error("Unexpected signed URL response type from storage for admin: %s", type(url_items))
                return []
            except Exception as err:
                logger.error("Failed to generate admin signed URLs: %s", err)
                return []

        # Under no circumstances return raw storage paths as usable image URLs
        return []

    def _map_to_admin_detail(self, raw: Dict[str, Any]) -> AdminListingDetail:
        financing_dict = self._extract_financing(raw)
        financing_info: Optional[AdminFinancingInfo] = None

        if financing_dict:
            verified_at_val = financing_dict.get("verified_at")
            if isinstance(verified_at_val, str):
                try:
                    verified_at_dt = datetime.fromisoformat(verified_at_val.replace("Z", "+00:00"))
                except Exception:
                    verified_at_dt = None
            elif isinstance(verified_at_val, datetime):
                verified_at_dt = verified_at_val
            else:
                verified_at_dt = None

            financing_info = AdminFinancingInfo(
                id=str(financing_dict.get("id")) if financing_dict.get("id") else None,
                financing_company=str(financing_dict.get("financing_company", "")),
                seller_compensation=float(financing_dict.get("seller_compensation", 0)),
                monthly_installment=float(financing_dict.get("monthly_installment", 0)),
                remaining_installments=int(financing_dict.get("remaining_installments", 0)),
                total_remaining_amount=float(financing_dict.get("total_remaining_amount", 0)),
                is_verified=bool(financing_dict.get("is_verified", False)),
                verification_note=financing_dict.get("verification_note"),
                verified_by=str(financing_dict.get("verified_by")) if financing_dict.get("verified_by") else None,
                verified_at=verified_at_dt,
            )

        seller_info = AdminSellerInfo(
            user_id=str(raw.get("user_id")) if raw.get("user_id") else None,
            name=raw.get("seller_name") or "بائع قسط أوفر",
            phone=raw.get("seller_phone"),
            email=raw.get("seller_email"),
        )

        return AdminListingDetail(
            id=str(raw["id"]),
            brand=raw.get("brand", ""),
            model=raw.get("model", ""),
            year=int(raw.get("year", 0)),
            mileage_km=int(raw.get("mileage_km", 0)),
            city=raw.get("city", ""),
            transmission=raw.get("transmission", ""),
            fuel_type=raw.get("fuel_type", ""),
            color=raw.get("color", ""),
            title_ar=raw.get("title_ar"),
            title_en=raw.get("title_en"),
            status=raw.get("status", ""),
            payment_status=str(raw.get("payment_status") or "unpaid"),
            created_at=raw.get("created_at"),
            updated_at=raw.get("updated_at"),
            status_updated_at=raw.get("status_updated_at"),
            seller=seller_info,
            financing=financing_info,
            images=self._extract_images(raw),
        )

    def get_pending_listings(
        self,
        page: int = 1,
        per_page: int = 12,
    ) -> AdminListingListResponse:
        """Retrieve paginated listings strictly in 'pending_review' status."""
        return self.get_listings(page=page, per_page=per_page, status_filter=ListingStatus.PENDING_REVIEW)

    def get_listings(
        self,
        page: int = 1,
        per_page: int = 12,
        status_filter: Optional[ListingStatus] = None,
    ) -> AdminListingListResponse:
        """Retrieve paginated listings, optionally filtered by a specific ListingStatus."""
        start_offset = (page - 1) * per_page
        end_offset = start_offset + per_page - 1

        try:
            query = (
                self.db.table("listings")
                .select(ADMIN_LISTING_PROJECTION, count="exact")
                .order("created_at", desc=True)
                .range(start_offset, end_offset)
            )

            if status_filter is not None:
                query = query.eq("status", status_filter.value)

            response = query.execute()
        except Exception as err:
            logger.error("Failed to query admin listings: %s", err)
            raise DatabaseOperationError("Failed to retrieve admin listings.")

        total_count = response.count if response.count is not None else 0
        raw_items = response.data or []
        items = [self._map_to_admin_detail(raw) for raw in raw_items]
        total_pages = (total_count + per_page - 1) // per_page if total_count > 0 else 0

        return AdminListingListResponse(
            items=items,
            total=total_count,
            page=page,
            per_page=per_page,
            total_pages=total_pages,
        )

    def get_stats(self) -> AdminStatsResponse:
        """Aggregate exact counts by database listing status and total equity volume."""
        try:
            response = (
                self.db.table("listings")
                .select("status, financings(seller_compensation)")
                .execute()
            )
        except Exception as err:
            logger.error("Failed to query admin listing stats: %s", err)
            raise DatabaseOperationError("Failed to retrieve admin statistics.")

        rows = response.data or []
        counts = {
            "pending_payment": 0,
            "pending_review": 0,
            "approved": 0,
            "rejected": 0,
            "sold": 0,
        }
        total_equity = 0.0
        for row in rows:
            st = str(row.get("status", "")).strip().lower()
            if st in counts:
                counts[st] += 1
            fin = self._extract_financing(row)
            if fin and fin.get("seller_compensation") is not None:
                try:
                    total_equity += float(fin["seller_compensation"])
                except (ValueError, TypeError):
                    pass

        return AdminStatsResponse(
            total=len(rows),
            pending_payment=counts["pending_payment"],
            pending_review=counts["pending_review"],
            approved=counts["approved"],
            rejected=counts["rejected"],
            sold=counts["sold"],
            total_equity_volume=total_equity,
        )

    def get_listing_detail(self, listing_id: str) -> Optional[AdminListingDetail]:
        """Retrieve full details of any listing for administrative review."""
        try:
            response = (
                self.db.table("listings")
                .select(ADMIN_LISTING_PROJECTION)
                .eq("id", listing_id)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to query admin listing detail for %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to retrieve listing details.")

        rows = response.data or []
        if not rows:
            return None
        return self._map_to_admin_detail(rows[0])

    def approve_listing(
        self,
        listing_id: str,
        admin_id: str,
        note: Optional[str] = None,
    ) -> AdminActionResponse:
        """
        Approve a listing:
        - Sets listings.status = 'approved', status_updated_at = now()
        - Sets financings.is_verified = True, verified_by = admin_id, verified_at = now()
        - State transition check: sold listings cannot be approved.
        """
        # Step 1: Verify current listing state and payment verification
        try:
            curr_res = self.db.table("listings").select("id, status, payment_status").eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to fetch listing status for %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to check listing state.")

        rows = curr_res.data or []
        if not rows:
            raise ListingNotFoundError(f"Listing with id '{listing_id}' not found.")

        current_status = rows[0].get("status")
        payment_status = str(rows[0].get("payment_status") or "unpaid").lower()
        if payment_status != "paid":
            raise InvalidStateTransitionError(
                "Cannot approve listing: payment has not been verified by an administrator."
            )
        if current_status != ListingStatus.PENDING_REVIEW.value:
            raise InvalidStateTransitionError(
                f"Cannot approve listing in status '{current_status}'. Only 'pending_review' listings can be approved."
            )

        now_dt = datetime.now(timezone.utc)
        now_iso = now_dt.isoformat()
        approval_note = note.strip() if note else "Approved by admin"

        # Step 2: Update listing status
        try:
            self.db.table("listings").update({
                "status": ListingStatus.APPROVED.value,
                "status_updated_at": now_iso,
            }).eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to update listing status for %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to update listing status.")

        # Step 3: Update financing verification metadata
        try:
            self.db.table("financings").update({
                "is_verified": True,
                "verified_by": admin_id,
                "verified_at": now_iso,
                "verification_note": approval_note,
            }).eq("listing_id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to update financing verification for listing %s: %s", listing_id, err)
            # Log warning; listing was marked approved, but financing note update had an issue
            pass

        return AdminActionResponse(
            listing_id=listing_id,
            status=ListingStatus.APPROVED.value,
            message="Listing approved successfully.",
            updated_at=now_dt,
            verification_note=approval_note,
        )

    def reject_listing(
        self,
        listing_id: str,
        admin_id: str,
        rejection_reason: str,
    ) -> AdminActionResponse:
        """
        Reject a listing:
        - Sets listings.status = 'rejected', status_updated_at = now()
        - Sets financings.verification_note = 'Rejected: <reason>', verified_by = admin_id, verified_at = now()
        - State transition check: sold listings cannot be rejected.
        """
        # Step 1: Verify current listing state
        try:
            curr_res = self.db.table("listings").select("id, status").eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to fetch listing status for %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to check listing state.")

        rows = curr_res.data or []
        if not rows:
            raise ListingNotFoundError(f"Listing with id '{listing_id}' not found.")

        current_status = rows[0].get("status")
        if current_status != ListingStatus.PENDING_REVIEW.value:
            raise InvalidStateTransitionError(
                f"Cannot reject listing in status '{current_status}'. Only 'pending_review' listings can be rejected."
            )

        now_dt = datetime.now(timezone.utc)
        now_iso = now_dt.isoformat()
        reason_text = f"Rejected: {rejection_reason.strip()}"

        # Step 2: Update listing status
        try:
            self.db.table("listings").update({
                "status": ListingStatus.REJECTED.value,
                "status_updated_at": now_iso,
            }).eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to update listing status for %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to update listing status.")

        # Step 3: Record rejection note in financings table
        try:
            self.db.table("financings").update({
                "is_verified": False,
                "verified_by": admin_id,
                "verified_at": now_iso,
                "verification_note": reason_text,
            }).eq("listing_id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to record rejection note in financings for listing %s: %s", listing_id, err)
            pass

        return AdminActionResponse(
            listing_id=listing_id,
            status=ListingStatus.REJECTED.value,
            message="Listing rejected.",
            updated_at=now_dt,
            verification_note=reason_text,
        )

    def remove_approved_listing(
        self,
        listing_id: str,
        admin_id: str,
        reason: str,
    ) -> AdminActionResponse:
        """
        Remove an already-approved listing from the public marketplace.
        - Only allowed when current status is 'approved'.
        - Sets listings.status = 'rejected', financings.is_verified = False.
        - Records removal reason in financings.verification_note.
        """
        try:
            curr_res = self.db.table("listings").select("id, status").eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to fetch listing status for %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to check listing state.")

        rows = curr_res.data or []
        if not rows:
            raise ListingNotFoundError(f"Listing with id '{listing_id}' not found.")

        current_status = rows[0].get("status")
        if current_status != ListingStatus.APPROVED.value:
            raise InvalidStateTransitionError(
                f"Cannot remove listing in status '{current_status}'. Only approved listings can be removed from the marketplace."
            )

        now_dt = datetime.now(timezone.utc)
        now_iso = now_dt.isoformat()
        reason_text = f"Removed from marketplace: {reason.strip()}"

        try:
            self.db.table("listings").update({
                "status": ListingStatus.REJECTED.value,
                "status_updated_at": now_iso,
            }).eq("id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to remove approved listing %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to update listing status.")

        try:
            self.db.table("financings").update({
                "is_verified": False,
                "verified_by": admin_id,
                "verified_at": now_iso,
                "verification_note": reason_text,
            }).eq("listing_id", listing_id).execute()
        except Exception as err:
            logger.error("Failed to update financing verification for removed listing %s: %s", listing_id, err)

        return AdminActionResponse(
            listing_id=listing_id,
            status=ListingStatus.REJECTED.value,
            message="Approved listing removed from marketplace.",
            updated_at=now_dt,
            verification_note=reason_text,
        )
