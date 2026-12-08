"""
Qest Awfar Listings Service

Encapsulates business logic and Supabase database interactions for listings.
Enforces security, data access rules, and data integrity:
- Only approved listings are accessible to the public.
- Explicit column selection prevents sensitive data (seller phone/email, verification notes)
  from even traveling across the network from PostgreSQL.
- Private seller contact info is never exposed.
- Internal financing verification metadata is never exposed.
- Missing or malformed required related records (like financings) trigger strict data integrity handling.
- Phase 5: Public image responses return signed URLs, not raw storage paths.
"""

import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.config import settings
from app.schemas.listings import (
    ListingCreate,
    ListingCreateResponse,
    ListingDetail,
    ListingFilters,
    ListingListResponse,
    ListingStatus,
    ListingSummary,
    PaymentStatus,
    PublicFinancing,
    PublicSeller,
    SellerListingDetail,
    SellerListingListResponse,
    WhatsAppContactResponse,
)

logger = logging.getLogger(__name__)

# Explicit column projection: Never query seller_phone, seller_email,
# verification_note, verified_by, or verified_at in public endpoints.
# Note: is_verified exists on the financings table, not on listings.
PUBLIC_LISTING_COLUMNS = (
    "id, user_id, status, seller_name, brand, model, year, "
    "mileage_km, city, transmission, fuel_type, color, "
    "title_ar, title_en, created_at, updated_at, "
    "financings(id, listing_id, financing_company, seller_compensation, "
    "monthly_installment, remaining_installments, total_remaining_amount, is_verified), "
    "car_images(id, listing_id, storage_path, is_primary, display_order)"
)

SELLER_LISTING_COLUMNS = (
    "id, user_id, status, payment_status, seller_name, brand, model, year, "
    "mileage_km, city, transmission, fuel_type, color, "
    "title_ar, title_en, created_at, updated_at, status_updated_at, "
    "financings(id, listing_id, financing_company, seller_compensation, "
    "monthly_installment, remaining_installments, total_remaining_amount, is_verified, verification_note), "
    "car_images(id, listing_id, storage_path, is_primary, display_order), "
    "listing_payments(id, status, rejection_reason, transaction_reference, amount, created_at)"
)


def normalize_egyptian_phone(phone: Optional[str]) -> Optional[str]:
    """
    Normalize Egyptian phone numbers into international E.164 format (+20...).
    Handles local numbers starting with 0 (e.g. 01012345678 -> +201012345678),
    +20..., 0020..., 20..., or 10-digit 1[0125]XXXXXXXX.
    Returns None if missing or invalid.
    """
    if not phone or not isinstance(phone, str):
        return None
    cleaned = re.sub(r"[\s\-\(\)\.]+", "", phone.strip())
    if not cleaned:
        return None

    if cleaned.startswith("00"):
        cleaned = "+" + cleaned[2:]

    if cleaned.startswith("+"):
        digits = cleaned[1:]
        if not digits.isdigit():
            return None
        if digits.startswith("20"):
            local_part = digits[2:]
            if local_part.startswith("0") and len(local_part) == 11:
                local_part = local_part[1:]
            if re.fullmatch(r"1[0125]\d{8}", local_part):
                return f"+20{local_part}"
            return None
        if 10 <= len(digits) <= 15:
            return f"+{digits}"
        return None

    if not cleaned.isdigit():
        return None

    # Local Egyptian mobile: 010/011/012/015 + 8 digits
    if re.fullmatch(r"01[0125]\d{8}", cleaned):
        return f"+20{cleaned[1:]}"

    # 10 digits Egyptian mobile without leading 0
    if re.fullmatch(r"1[0125]\d{8}", cleaned):
        return f"+20{cleaned}"

    # International Egyptian without +
    if re.fullmatch(r"201[0125]\d{8}", cleaned):
        return f"+{cleaned}"

    return None


class DataIntegrityError(Exception):
    """Raised when expected relational data (e.g. required financing record) is missing or malformed."""
    pass


class DatabaseOperationError(Exception):
    """Raised when a database insert, update, or delete operation fails."""
    pass


class ListingService:
    def __init__(self, db: Client):
        self.db = db

    def _extract_financing(self, listing_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Safely extract the financing record regardless of whether PostgREST returns a dict or list."""
        financings_raw = listing_data.get("financings")
        if isinstance(financings_raw, list):
            return financings_raw[0] if len(financings_raw) > 0 else None
        elif isinstance(financings_raw, dict):
            return financings_raw
        return None

    def _extract_sorted_images(
        self,
        listing_data: Dict[str, Any],
        allow_any_status: bool = False,
    ) -> List[str]:
        """
        Filter malformed entries and sort car images with is_primary=True first,
        then by display_order ascending.

        Phase 5: Returns signed URLs from the private bucket.
        Never falls back to raw storage paths.
        Public endpoints only sign images for approved listings unless allow_any_status=True (owner views).
        """
        car_images_raw = listing_data.get("car_images") or []
        if not isinstance(car_images_raw, list):
            return []

        # Filter out invalid entries before sorting
        valid_images = [
            img for img in car_images_raw
            if isinstance(img, dict) and isinstance(img.get("storage_path"), str) and img.get("storage_path").strip()
        ]

        def sort_key(img: Dict[str, Any]) -> Tuple[int, int]:
            is_primary_val = 0 if img.get("is_primary") is True else 1
            display_order = img.get("display_order", 0)
            try:
                display_order_val = int(display_order)
            except (ValueError, TypeError):
                display_order_val = 0
            return (is_primary_val, display_order_val)

        sorted_images = sorted(valid_images, key=sort_key)
        storage_paths = [img["storage_path"] for img in sorted_images]

        can_sign = allow_any_status or listing_data.get("status") == ListingStatus.APPROVED.value
        if storage_paths and can_sign:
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
                            "Failed to generate signed URL for image path: %s",
                            storage_paths[idx] if idx < len(storage_paths) else "unknown"
                        )
                    return signed
                logger.error("Unexpected signed URL response type from storage: %s", type(url_items))
                return []
            except Exception as err:
                logger.error("Failed to generate signed URLs for listing %s: %s", listing_data.get("id"), err)
                return []

        # Under no circumstances return raw storage paths as usable image URLs
        return []

    def _map_to_summary(
        self,
        data: Dict[str, Any],
        allow_any_status_images: bool = False,
    ) -> ListingSummary:
        """Map raw database record to public ListingSummary with strict validation."""
        listing_id = str(data.get("id"))
        financing_dict = self._extract_financing(data)

        if not financing_dict:
            raise DataIntegrityError(f"Listing {listing_id} is missing its mandatory financing record.")

        # Strict validation of is_verified: must be an explicit boolean
        is_verified_raw = financing_dict.get("is_verified")
        if not isinstance(is_verified_raw, bool):
            raise DataIntegrityError(
                f"Listing {listing_id} financing record has missing or malformed 'is_verified' field: {is_verified_raw!r}."
            )

        # Strict validation of mandatory financing numerical terms
        try:
            seller_comp = float(financing_dict["seller_compensation"])
            monthly_inst = float(financing_dict["monthly_installment"])
            remaining_inst = int(financing_dict["remaining_installments"])
            total_rem = float(financing_dict["total_remaining_amount"])
            company = str(financing_dict.get("financing_company") or "").strip()
            if not company:
                raise ValueError("Empty or missing financing_company")
        except (KeyError, ValueError, TypeError) as err:
            raise DataIntegrityError(
                f"Listing {listing_id} financing record contains invalid or missing financial data: {err}"
            )

        seller = PublicSeller(
            id=str(data.get("user_id")) if data.get("user_id") else None,
            name=data.get("seller_name") or "بائع قسط أوفر",
        )

        financing = PublicFinancing(
            seller_compensation=seller_comp,
            monthly_installment=monthly_inst,
            remaining_installments=remaining_inst,
            total_remaining_amount=total_rem,
            financing_company=company,
            is_verified=is_verified_raw,
        )

        return ListingSummary(
            id=listing_id,
            title_ar=data.get("title_ar"),
            title_en=data.get("title_en"),
            brand=data.get("brand", ""),
            model=data.get("model", ""),
            year=int(data.get("year", 0)),
            mileage_km=int(data.get("mileage_km", 0)),
            city=data.get("city", ""),
            transmission=data.get("transmission", ""),
            fuel_type=data.get("fuel_type", ""),
            color=data.get("color", ""),
            status=data.get("status", ""),
            images=self._extract_sorted_images(data, allow_any_status=allow_any_status_images),
            financing=financing,
            seller=seller,
            created_at=data.get("created_at"),
        )

    def _map_to_detail(
        self,
        data: Dict[str, Any],
        allow_any_status_images: bool = False,
    ) -> ListingDetail:
        """Map raw database record to public ListingDetail."""
        summary = self._map_to_summary(data, allow_any_status_images=allow_any_status_images)
        return ListingDetail(
            **summary.model_dump(),
            updated_at=data.get("updated_at"),
        )

    def _map_to_seller_detail(self, data: Dict[str, Any]) -> SellerListingDetail:
        """Map raw database record to authenticated seller's own listing detail."""
        detail = self._map_to_detail(data, allow_any_status_images=True)
        financing_dict = self._extract_financing(data) or {}
        payments_raw = data.get("listing_payments") or []
        latest_payment: Dict[str, Any] = {}
        if isinstance(payments_raw, list) and payments_raw:
            sorted_payments = sorted(
                [p for p in payments_raw if isinstance(p, dict)],
                key=lambda p: str(p.get("created_at") or ""),
                reverse=True,
            )
            if sorted_payments:
                latest_payment = sorted_payments[0]
        elif isinstance(payments_raw, dict):
            latest_payment = payments_raw

        return SellerListingDetail(
            **detail.model_dump(),
            status_updated_at=data.get("status_updated_at"),
            verification_note=financing_dict.get("verification_note"),
            payment_status=str(data.get("payment_status") or latest_payment.get("status") or PaymentStatus.UNPAID.value),
            payment_rejection_reason=latest_payment.get("rejection_reason"),
            payment_transaction_reference=latest_payment.get("transaction_reference"),
            payment_amount=float(latest_payment["amount"]) if latest_payment.get("amount") is not None else None,
        )

    def get_approved_listings(
        self,
        filters: ListingFilters,
        page: int = 1,
        per_page: int = 12,
    ) -> ListingListResponse:
        """
        Retrieve paginated list of approved listings with filters.
        Enforces status = approved.
        Uses explicit column selection to restrict data retrieved from the database.
        """
        # Step 1: Handle financing filters if specified
        has_financing_filters = any([
            filters.min_compensation is not None,
            filters.max_compensation is not None,
            filters.min_monthly is not None,
            filters.max_monthly is not None,
        ])

        matching_listing_ids: Optional[List[str]] = None
        if has_financing_filters:
            f_query = self.db.table("financings").select("listing_id")
            if filters.min_compensation is not None:
                f_query = f_query.gte("seller_compensation", filters.min_compensation)
            if filters.max_compensation is not None:
                f_query = f_query.lte("seller_compensation", filters.max_compensation)
            if filters.min_monthly is not None:
                f_query = f_query.gte("monthly_installment", filters.min_monthly)
            if filters.max_monthly is not None:
                f_query = f_query.lte("monthly_installment", filters.max_monthly)

            f_res = f_query.execute()
            matching_listing_ids = [
                str(row["listing_id"])
                for row in (f_res.data or [])
                if isinstance(row, dict) and "listing_id" in row
            ]
            if not matching_listing_ids:
                return ListingListResponse(
                    items=[],
                    total=0,
                    page=page,
                    per_page=per_page,
                    total_pages=0,
                )

        # Step 2: Build main listings query with explicit columns
        query = self.db.table("listings").select(
            PUBLIC_LISTING_COLUMNS,
            count="exact",
        ).eq("status", ListingStatus.APPROVED.value)

        # Apply vehicle filters
        if filters.brand:
            query = query.ilike("brand", f"%{filters.brand.strip()}%")
        if filters.model:
            query = query.ilike("model", f"%{filters.model.strip()}%")
        if filters.city:
            query = query.ilike("city", f"%{filters.city.strip()}%")
        if filters.min_year is not None:
            query = query.gte("year", filters.min_year)
        if filters.max_year is not None:
            query = query.lte("year", filters.max_year)
        if filters.transmission:
            query = query.eq("transmission", filters.transmission.strip().lower())
        if filters.fuel_type:
            query = query.eq("fuel_type", filters.fuel_type.strip().lower())

        if matching_listing_ids is not None:
            query = query.in_("id", matching_listing_ids)

        # Sort newest first
        query = query.order("created_at", desc=True)

        # Apply pagination
        start_offset = (page - 1) * per_page
        end_offset = start_offset + per_page - 1
        query = query.range(start_offset, end_offset)

        response = query.execute()
        total_count = response.count if response.count is not None else 0
        raw_items = response.data or []

        items: List[ListingSummary] = []
        for raw in raw_items:
            try:
                items.append(self._map_to_summary(raw))
            except DataIntegrityError as err:
                logger.error("Skipping corrupted approved listing: %s", err)
                continue

        total_pages = (total_count + per_page - 1) // per_page if total_count > 0 else 0

        return ListingListResponse(
            items=items,
            total=total_count,
            page=page,
            per_page=per_page,
            total_pages=total_pages,
        )

    def get_listing_by_id(self, listing_id: str) -> Optional[ListingDetail]:
        """
        Retrieve detail for a single listing by ID.
        Uses explicit column selection to restrict data retrieved from the database.
        Returns None if the listing does not exist or is not approved.
        Raises DataIntegrityError if mandatory financing record is missing or malformed.
        """
        response = self.db.table("listings").select(
            PUBLIC_LISTING_COLUMNS
        ).eq("id", listing_id).execute()

        rows = response.data or []
        if not rows:
            return None

        record = rows[0]

        # Enforce that only approved listings are publicly accessible
        if record.get("status") != ListingStatus.APPROVED.value:
            logger.info("Access denied to listing %s: status is '%s', not 'approved'", listing_id, record.get("status"))
            return None

        return self._map_to_detail(record)

    def get_whatsapp_contact(self, listing_id: str, lang: str = "ar") -> Optional[WhatsAppContactResponse]:
        """
        Generate a WhatsApp contact URL for an approved listing.
        Only approved listings are accessible. Never exposes seller email.
        """
        response = (
            self.db.table("listings")
            .select("id, status, brand, model, year, title_ar, title_en, seller_phone")
            .eq("id", listing_id)
            .execute()
        )
        rows = response.data or []
        if not rows:
            return None

        record = rows[0]
        if record.get("status") != ListingStatus.APPROVED.value:
            return None

        normalized_e164 = normalize_egyptian_phone(record.get("seller_phone"))
        if not normalized_e164:
            msg = (
                "رقم هاتف البائع غير متاح أو غير صالح للتواصل عبر واتساب."
                if lang == "ar"
                else "Seller phone number is missing or invalid for WhatsApp contact."
            )
            return WhatsAppContactResponse(available=False, whatsapp_url=None, message=msg)

        wa_digits = normalized_e164.lstrip("+")
        fallback_title = f"{record.get('brand', '')} {record.get('model', '')} {record.get('year', '')}".strip()
        car_title = (
            (record.get("title_ar") if lang == "ar" else record.get("title_en"))
            or record.get("title_ar")
            or record.get("title_en")
            or fallback_title
        )
        short_ref = str(listing_id)[:8]

        if lang == "en":
            text_message = (
                f"Hello, I am interested in your vehicle listed on Qest Awfar: {car_title} "
                f"(Listing Ref: {short_ref}). Could we share more details?"
            )
        else:
            text_message = (
                f"مرحباً، أنا مهتم بسيارتك المعروضة على قسط أوفر: {car_title} "
                f"(رقم المرجع: {short_ref}). هل يمكننا معرفة المزيد من التفاصيل؟"
            )

        whatsapp_url = f"https://wa.me/{wa_digits}?text={quote(text_message)}"
        return WhatsAppContactResponse(
            available=True,
            whatsapp_url=whatsapp_url,
            message=None,
        )

    def get_my_listings(
        self,
        user_id: str,
        page: int = 1,
        per_page: int = 20,
    ) -> SellerListingListResponse:
        """
        Retrieve paginated listings belonging strictly to the authenticated seller (user_id).
        Includes all statuses (pending_review, approved, rejected, sold).
        """
        start_offset = (page - 1) * per_page
        end_offset = start_offset + per_page - 1

        try:
            response = (
                self.db.table("listings")
                .select(SELLER_LISTING_COLUMNS, count="exact")
                .eq("user_id", user_id)
                .order("created_at", desc=True)
                .range(start_offset, end_offset)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to fetch listings for seller %s: %s", user_id, err)
            raise DatabaseOperationError("Failed to retrieve your listings.")

        total_count = response.count if response.count is not None else 0
        raw_items = response.data or []
        items: List[SellerListingDetail] = []
        for raw in raw_items:
            try:
                items.append(self._map_to_seller_detail(raw))
            except DataIntegrityError as err:
                logger.error("Skipping corrupted seller listing %s: %s", raw.get("id"), err)
                continue

        total_pages = (total_count + per_page - 1) // per_page if total_count > 0 else 0
        return SellerListingListResponse(
            items=items,
            total=total_count,
            page=page,
            per_page=per_page,
            total_pages=total_pages,
        )

    def get_my_listing_by_id(
        self,
        listing_id: str,
        user_id: str,
    ) -> Optional[SellerListingDetail]:
        """
        Retrieve a single listing belonging to the authenticated seller.
        Enforces ownership on the database query (eq user_id).
        """
        try:
            response = (
                self.db.table("listings")
                .select(SELLER_LISTING_COLUMNS)
                .eq("id", listing_id)
                .eq("user_id", user_id)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to fetch listing %s for user %s: %s", listing_id, user_id, err)
            raise DatabaseOperationError("Failed to retrieve listing.")

        rows = response.data or []
        if not rows:
            return None
        return self._map_to_seller_detail(rows[0])

    def create_listing(self, data: ListingCreate, user_id: str) -> ListingCreateResponse:
        """
        Create a new listing associated with an authenticated Supabase user ID.
        Starts in 'pending_payment' status with payment_status='unpaid' until InstaPay payment is submitted and verified.
        """
        return self._create_listing_record(
            data,
            user_id=user_id,
            initial_status=ListingStatus.PENDING_PAYMENT.value,
            initial_payment_status=PaymentStatus.UNPAID.value,
        )

    def create_guest_listing(self, data: ListingCreate) -> ListingCreateResponse:
        """
        Legacy internal helper for guest listing creation (user_id=None).
        """
        return self._create_listing_record(
            data,
            user_id=None,
            initial_status=ListingStatus.PENDING_REVIEW.value,
            initial_payment_status=None,
        )

    def _create_listing_record(
        self,
        data: ListingCreate,
        user_id: Optional[str] = None,
        initial_status: str = ListingStatus.PENDING_PAYMENT.value,
        initial_payment_status: Optional[str] = PaymentStatus.UNPAID.value,
    ) -> ListingCreateResponse:
        """
        Create a new listing with server-controlled user_id and status.
        Enforces compensating rollback: if the associated financing record fails to insert,
        the newly created listing is automatically deleted to prevent orphaned records.
        """
        # Step 1: Prepare listing payload with strict server-side overrides
        listing_payload = {
            "user_id": user_id,  # Derived strictly from validated auth token (or None in legacy helper)
            "status": initial_status,
            "seller_name": data.seller_name.strip(),
            "seller_phone": data.seller_phone.strip(),
            "seller_email": data.seller_email.strip().lower() if data.seller_email else None,
            "brand": data.brand.strip(),
            "model": data.model.strip(),
            "year": data.year,
            "mileage_km": data.mileage_km,
            "city": data.city.strip(),
            "transmission": data.transmission.strip().lower(),
            "fuel_type": data.fuel_type.strip().lower(),
            "color": data.color.strip(),
            "title_ar": data.title_ar.strip(),
            "title_en": data.title_en.strip(),
        }
        if initial_payment_status is not None:
            listing_payload["payment_status"] = initial_payment_status

        # Step 2: Insert into listings table
        try:
            listing_res = self.db.table("listings").insert(listing_payload).execute()
            if not listing_res.data:
                raise DatabaseOperationError("Database returned no data after creating listing.")
            created_listing = listing_res.data[0]
            listing_id = str(created_listing["id"])
        except Exception as err:
            logger.error("Failed to insert listing into database: %s", err)
            raise DatabaseOperationError("Failed to create car listing record.")

        # Step 3: Insert associated financing record with compensating rollback
        financing_payload = {
            "listing_id": listing_id,
            "financing_company": data.financing_company.strip(),
            "seller_compensation": float(data.seller_compensation),
            "monthly_installment": float(data.monthly_installment),
            "remaining_installments": int(data.remaining_installments),
            "total_remaining_amount": float(data.total_remaining_amount),
            "is_verified": False,  # Always unverified initially
        }

        try:
            financing_res = self.db.table("financings").insert(financing_payload).execute()
            if not financing_res.data:
                raise DatabaseOperationError("Database returned no data after creating financing.")
        except Exception as financing_err:
            logger.error(
                "Financing insertion failed for listing_id=%s: %s. Initiating compensating rollback.",
                listing_id,
                financing_err,
            )
            # Attempt compensating rollback: delete the orphaned listing
            try:
                self.db.table("listings").delete().eq("id", listing_id).execute()
                logger.info("Compensating rollback successful: deleted orphaned listing_id=%s", listing_id)
            except Exception as rollback_err:
                logger.critical(
                    "CRITICAL: Compensating rollback FAILED for orphaned listing_id=%s: %s. Manual cleanup required.",
                    listing_id,
                    rollback_err,
                )
            raise DatabaseOperationError("Failed to save financing details. Listing creation was rolled back.")

        # Parse or default created_at
        created_at_val = created_listing.get("created_at")
        if isinstance(created_at_val, str):
            try:
                created_at_dt = datetime.fromisoformat(created_at_val.replace("Z", "+00:00"))
            except Exception:
                created_at_dt = datetime.now(timezone.utc)
        elif isinstance(created_at_val, datetime):
            created_at_dt = created_at_val
        else:
            created_at_dt = datetime.now(timezone.utc)

        from app.core.security import generate_upload_token
        upload_token = generate_upload_token(listing_id)

        msg = (
            "Listing submitted successfully and is awaiting payment."
            if initial_status == ListingStatus.PENDING_PAYMENT.value
            else "Listing submitted successfully and is pending review."
        )
        return ListingCreateResponse(
            id=listing_id,
            status=initial_status,
            message=msg,
            created_at=created_at_dt,
            upload_token=upload_token,
        )
