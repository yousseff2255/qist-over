"""
Qest Awfar - Phase 2A Listing Retrieval Unit & API Tests

Verifies:
- Public listing retrieval returns only status = approved.
- Explicit column projection: sensitive seller info and admin notes are not selected.
- Strict data integrity: is_verified must be boolean; missing/malformed financing raises DataIntegrityError.
- Malformed image records (non-dicts, missing storage_path) are filtered safely.
- Correct response schema mapping and camelCase/snake_case safety.
- Pagination calculations (total, page, per_page, total_pages).
- Query filtering (brand, model, city, year range, transmission, fuel_type, financing).
- Detail endpoint returns 404 for non-existent or non-approved listings.
- Image sorting: is_primary first, then display_order.
- Security boundaries:
    - seller_phone and seller_email are NEVER exposed in public responses.
    - verification_note, verified_by, and verified_at are NEVER exposed.
Compatible with pytest and standard unittest.
"""

import unittest
from datetime import datetime
from unittest.mock import MagicMock

from app.schemas.listings import (
    ListingCreate,
    ListingCreateResponse,
    ListingDetail,
    ListingFilters,
    ListingListResponse,
    ListingStatus,
    ListingSummary,
    PublicFinancing,
    PublicSeller,
)
from app.services.listings import (
    PUBLIC_LISTING_COLUMNS,
    DataIntegrityError,
    DatabaseOperationError,
    ListingService,
)
from pydantic import ValidationError


class MockSupabaseQuery:
    """Mock builder for chaining Supabase PostgREST query methods."""

    def __init__(self, data=None, count=None):
        self._data = data if data is not None else []
        self._count = count if count is not None else (len(self._data) if self._data else 0)
        self.applied_select = None
        self.applied_filters = []
        self.applied_range = None
        self.applied_order = None
        self.inserted_payload = None
        self.is_delete = False

    def insert(self, payload):
        self.inserted_payload = payload
        return self

    def delete(self):
        self.is_delete = True
        return self

    def select(self, *args, **kwargs):
        self.applied_select = args
        return self

    def eq(self, column, value):
        self.applied_filters.append(("eq", column, value))
        return self

    def ilike(self, column, value):
        self.applied_filters.append(("ilike", column, value))
        return self

    def gte(self, column, value):
        self.applied_filters.append(("gte", column, value))
        return self

    def lte(self, column, value):
        self.applied_filters.append(("lte", column, value))
        return self

    def in_(self, column, values):
        self.applied_filters.append(("in_", column, values))
        return self

    def order(self, column, **kwargs):
        self.applied_order = (column, kwargs)
        return self

    def range(self, start, end):
        self.applied_range = (start, end)
        return self

    def execute(self):
        result = MagicMock()
        result.data = self._data
        result.count = self._count
        return result


def sample_db_listing(
    listing_id="list-123",
    status="approved",
    with_financing=True,
    images=None,
    is_verified=True,
):
    """Generate a realistic raw listing record as returned by Supabase."""
    images = images or [
        {"storage_path": "listings/list-123/side.jpg", "is_primary": False, "display_order": 2},
        {"storage_path": "listings/list-123/front.jpg", "is_primary": True, "display_order": 1},
        {"storage_path": "listings/list-123/interior.jpg", "is_primary": False, "display_order": 0},
    ]

    record = {
        "id": listing_id,
        "user_id": "usr-456",
        "status": status,
        "seller_name": "أحمد محمود",
        "seller_phone": "+201012345678",
        "seller_email": "ahmed@example.com",
        "brand": "Toyota",
        "model": "Corolla",
        "year": 2023,
        "mileage_km": 28000,
        "city": "القاهرة",
        "transmission": "automatic",
        "fuel_type": "petrol",
        "color": "أبيض",
        "title_ar": "تويوتا كورولا 2023 الفئة الثالثة",
        "title_en": "Toyota Corolla 2023 Comfort Edition",
        "created_at": "2026-10-25T14:30:00Z",
        "updated_at": "2026-10-26T10:00:00Z",
        "car_images": images,
    }

    if with_financing:
        record["financings"] = {
            "id": "fin-789",
            "listing_id": listing_id,
            "financing_company": "بنك القاهرة",
            "seller_compensation": 250000.0,
            "monthly_installment": 14500.0,
            "remaining_installments": 34,
            "total_remaining_amount": 493000.0,
            "is_verified": is_verified,
            "verification_note": "Confidential internal risk evaluation",
            "verified_by": "admin-001",
            "verified_at": "2026-10-25T16:00:00Z",
        }
    else:
        record["financings"] = None

    return record


class TestListingService(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()
        self.mock_db.storage.from_.return_value.create_signed_urls.side_effect = (
            lambda paths, exp: [{"path": p, "signedURL": p} for p in paths]
        )

    def test_explicit_column_selection_in_queries(self):
        """Query must explicitly project columns and never request sensitive fields."""
        raw_record = sample_db_listing()
        mock_query = MockSupabaseQuery(data=[raw_record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        service.get_approved_listings(filters=ListingFilters(), page=1, per_page=12)

        selected_columns = mock_query.applied_select[0]
        # Must be exact explicit projection
        self.assertEqual(selected_columns, PUBLIC_LISTING_COLUMNS)
        # Top-level listings columns must NOT include is_verified (it belongs to financings)
        top_level_part = selected_columns.split("financings(")[0]
        self.assertNotIn("is_verified", top_level_part)
        # Nested financings must include is_verified
        self.assertIn("financings(", selected_columns)
        self.assertIn("is_verified", selected_columns)
        # Sensitive seller fields must not be queried
        self.assertNotIn("seller_phone", selected_columns)
        self.assertNotIn("seller_email", selected_columns)
        # Sensitive internal verification fields must not be queried
        self.assertNotIn("verification_note", selected_columns)
        self.assertNotIn("verified_by", selected_columns)
        self.assertNotIn("verified_at", selected_columns)

    def test_get_approved_listings_basic_mapping(self):
        """Test proper field extraction and mapping to public response model."""
        raw_record = sample_db_listing()
        mock_query = MockSupabaseQuery(data=[raw_record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        filters = ListingFilters()
        result = service.get_approved_listings(filters=filters, page=1, per_page=12)

        self.assertIsInstance(result, ListingListResponse)
        self.assertEqual(result.total, 1)
        self.assertEqual(result.page, 1)
        self.assertEqual(result.per_page, 12)
        self.assertEqual(result.total_pages, 1)
        self.assertEqual(len(result.items), 1)

        item = result.items[0]
        self.assertIsInstance(item, ListingSummary)
        self.assertEqual(item.id, "list-123")
        self.assertEqual(item.brand, "Toyota")
        self.assertEqual(item.model, "Corolla")
        self.assertEqual(item.year, 2023)
        self.assertEqual(item.mileage_km, 28000)
        self.assertEqual(item.city, "القاهرة")
        self.assertEqual(item.status, "approved")

        # Check Seller mapping
        self.assertIsInstance(item.seller, PublicSeller)
        self.assertEqual(item.seller.id, "usr-456")
        self.assertEqual(item.seller.name, "أحمد محمود")

        # Check Financing mapping
        self.assertIsInstance(item.financing, PublicFinancing)
        self.assertEqual(item.financing.seller_compensation, 250000.0)
        self.assertEqual(item.financing.monthly_installment, 14500.0)
        self.assertEqual(item.financing.remaining_installments, 34)
        self.assertEqual(item.financing.total_remaining_amount, 493000.0)
        self.assertEqual(item.financing.financing_company, "بنك القاهرة")
        self.assertTrue(item.financing.is_verified)

    def test_strict_is_verified_validation(self):
        """is_verified must be a boolean; missing or non-boolean values raise DataIntegrityError."""
        for invalid_val in ["true", "false", 1, 0, None, "verified"]:
            corrupt = sample_db_listing(listing_id="corrupt-val", is_verified=invalid_val)
            mock_query = MockSupabaseQuery(data=[corrupt], count=1)
            self.mock_db.table.return_value = mock_query

            service = ListingService(self.mock_db)
            with self.assertRaises(DataIntegrityError):
                service.get_listing_by_id("corrupt-val")

    def test_malformed_car_images_filtered_safely(self):
        """Non-dict items or items without storage_path must be filtered before sorting without crashing."""
        malformed_images = [
            None,
            "just_a_string.jpg",
            12345,
            {},
            {"is_primary": True},  # missing storage_path
            {"storage_path": "", "is_primary": True},  # empty storage_path
            {"storage_path": "valid_primary.jpg", "is_primary": True, "display_order": 2},
            {"storage_path": "valid_secondary.jpg", "is_primary": False, "display_order": "invalid_num"},
            {"storage_path": "valid_third.jpg", "is_primary": False, "display_order": 1},
        ]
        record = sample_db_listing(images=malformed_images)
        mock_query = MockSupabaseQuery(data=[record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        detail = service.get_listing_by_id("list-123")

        self.assertIsNotNone(detail)
        self.assertEqual(len(detail.images), 3)
        self.assertEqual(detail.images[0], "valid_primary.jpg")  # primary is first
        self.assertEqual(detail.images[1], "valid_secondary.jpg")  # order fallback 0
        self.assertEqual(detail.images[2], "valid_third.jpg")  # order 1

    def test_security_rules_no_private_fields_exposed(self):
        """CRITICAL SECURITY TEST: Ensure private contact and admin verification fields never leak."""
        raw_record = sample_db_listing()
        mock_query = MockSupabaseQuery(data=[raw_record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        result = service.get_approved_listings(filters=ListingFilters(), page=1, per_page=12)

        dumped = result.items[0].model_dump()
        dumped_str = str(dumped)

        # Private seller contact info check
        self.assertNotIn("seller_phone", dumped)
        self.assertNotIn("seller_email", dumped)
        self.assertNotIn("+201012345678", dumped_str)
        self.assertNotIn("ahmed@example.com", dumped_str)

        # Private admin verification check
        financing_dump = dumped["financing"]
        self.assertNotIn("verification_note", financing_dump)
        self.assertNotIn("verified_by", financing_dump)
        self.assertNotIn("verified_at", financing_dump)
        self.assertNotIn("Confidential internal risk evaluation", dumped_str)
        self.assertNotIn("admin-001", dumped_str)

    def test_image_sorting_primary_first_then_display_order(self):
        """Images must be sorted with is_primary=True first, then by display_order ascending."""
        raw_images = [
            {"storage_path": "path/third.jpg", "is_primary": False, "display_order": 5},
            {"storage_path": "path/first_primary.jpg", "is_primary": True, "display_order": 10},
            {"storage_path": "path/second.jpg", "is_primary": False, "display_order": 1},
        ]
        raw_record = sample_db_listing(images=raw_images)
        mock_query = MockSupabaseQuery(data=[raw_record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        result = service.get_approved_listings(filters=ListingFilters(), page=1, per_page=12)

        images = result.items[0].images
        self.assertEqual(len(images), 3)
        self.assertEqual(images[0], "path/first_primary.jpg")  # primary is first
        self.assertEqual(images[1], "path/second.jpg")         # order 1
        self.assertEqual(images[2], "path/third.jpg")          # order 5

    def test_enforces_status_approved_query(self):
        """Query must always filter by status = approved."""
        mock_query = MockSupabaseQuery(data=[], count=0)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        service.get_approved_listings(filters=ListingFilters(), page=1, per_page=12)

        self.assertIn(("eq", "status", ListingStatus.APPROVED.value), mock_query.applied_filters)

    def test_pagination_calculations(self):
        """Verify pagination offset, range, and total_pages calculations."""
        mock_query = MockSupabaseQuery(data=[], count=25)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)

        # Page 1, per_page 10 -> range(0, 9), total_pages = 3
        res1 = service.get_approved_listings(filters=ListingFilters(), page=1, per_page=10)
        self.assertEqual(mock_query.applied_range, (0, 9))
        self.assertEqual(res1.total_pages, 3)

        # Page 3, per_page 10 -> range(20, 29), total_pages = 3
        res3 = service.get_approved_listings(filters=ListingFilters(), page=3, per_page=10)
        self.assertEqual(mock_query.applied_range, (20, 29))
        self.assertEqual(res3.total_pages, 3)

    def test_vehicle_filters_applied(self):
        """Verify vehicle filters are properly added to the query."""
        mock_query = MockSupabaseQuery(data=[], count=0)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        filters = ListingFilters(
            brand="Hyundai",
            model="Tucson",
            city="Giza",
            min_year=2021,
            max_year=2024,
            transmission="automatic",
            fuel_type="petrol",
        )
        service.get_approved_listings(filters=filters, page=1, per_page=12)

        self.assertIn(("ilike", "brand", "%Hyundai%"), mock_query.applied_filters)
        self.assertIn(("ilike", "model", "%Tucson%"), mock_query.applied_filters)
        self.assertIn(("ilike", "city", "%Giza%"), mock_query.applied_filters)
        self.assertIn(("gte", "year", 2021), mock_query.applied_filters)
        self.assertIn(("lte", "year", 2024), mock_query.applied_filters)
        self.assertIn(("eq", "transmission", "automatic"), mock_query.applied_filters)
        self.assertIn(("eq", "fuel_type", "petrol"), mock_query.applied_filters)

    def test_financing_filters_short_circuit_when_no_match(self):
        """When financing filters match no records, short circuit with empty list."""
        financings_query = MockSupabaseQuery(data=[], count=0)
        self.mock_db.table.return_value = financings_query

        service = ListingService(self.mock_db)
        filters = ListingFilters(min_compensation=500000)
        result = service.get_approved_listings(filters=filters, page=1, per_page=12)

        self.assertEqual(result.total, 0)
        self.assertEqual(len(result.items), 0)

    def test_missing_financing_data_integrity_handling(self):
        """A corrupt listing missing its financing record should raise DataIntegrityError in detail view."""
        corrupt_record = sample_db_listing(with_financing=False)
        mock_query = MockSupabaseQuery(data=[corrupt_record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)

        # In detail view, must raise DataIntegrityError
        with self.assertRaises(DataIntegrityError):
            service.get_listing_by_id("list-123")

    def test_corrupt_listing_omitted_from_public_list(self):
        """A corrupt listing missing financing should be logged and excluded from the public list."""
        corrupt_record = sample_db_listing(listing_id="corrupt-1", with_financing=False)
        valid_record = sample_db_listing(listing_id="valid-2", with_financing=True)

        mock_query = MockSupabaseQuery(data=[corrupt_record, valid_record], count=2)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        result = service.get_approved_listings(filters=ListingFilters(), page=1, per_page=12)

        # Only the valid listing should be included
        self.assertEqual(len(result.items), 1)
        self.assertEqual(result.items[0].id, "valid-2")

    def test_get_listing_by_id_approved_success(self):
        """Approved listing detail returns successfully."""
        record = sample_db_listing(listing_id="list-999", status="approved")
        mock_query = MockSupabaseQuery(data=[record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        detail = service.get_listing_by_id("list-999")

        self.assertIsNotNone(detail)
        self.assertIsInstance(detail, ListingDetail)
        self.assertEqual(detail.id, "list-999")
        self.assertEqual(detail.brand, "Toyota")

    def test_get_listing_by_id_non_approved_returns_none(self):
        """Non-approved listings (pending_review, rejected, etc.) must return None (404 in API)."""
        for unapproved_status in ["pending_review", "rejected", "sold", "draft"]:
            record = sample_db_listing(listing_id="list-unapproved", status=unapproved_status)
            mock_query = MockSupabaseQuery(data=[record], count=1)
            self.mock_db.table.return_value = mock_query

            service = ListingService(self.mock_db)
            detail = service.get_listing_by_id("list-unapproved")

            self.assertIsNone(
                detail,
                f"Expected None for listing with status '{unapproved_status}', but got {detail}"
            )

    def test_get_listing_by_id_not_found_returns_none(self):
        """Non-existent listing returns None."""
        mock_query = MockSupabaseQuery(data=[], count=0)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        detail = service.get_listing_by_id("non-existent-id")
        self.assertIsNone(detail)


class TestListingAPIRoutes(unittest.TestCase):
    """Integration tests for listing API route endpoints."""

    def test_route_get_listing_detail_404_when_not_found(self):
        """Route returns 404 when service returns None."""
        from app.api.routes.listings import view_listing
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_service.get_listing_by_id.return_value = None

        with self.assertRaises(HTTPException) as ctx:
            view_listing(listing_id="missing-id", service=mock_service)

        self.assertEqual(ctx.exception.status_code, 404)

    def test_route_get_listing_detail_500_on_data_integrity(self):
        """Route returns 500 when DataIntegrityError is raised."""
        from app.api.routes.listings import view_listing
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_service.get_listing_by_id.side_effect = DataIntegrityError("Corrupt data")

        with self.assertRaises(HTTPException) as ctx:
            view_listing(listing_id="corrupt-id", service=mock_service)

        self.assertEqual(ctx.exception.status_code, 500)
        self.assertIn("Data integrity issue", ctx.exception.detail)

    def test_route_browse_listings_delegates_to_service(self):
        """Browse listings endpoint correctly forwards filters to service."""
        from app.api.routes.listings import browse_listings

        mock_service = MagicMock()
        mock_service.get_approved_listings.return_value = ListingListResponse(
            items=[], total=0, page=1, per_page=10, total_pages=0
        )

        res = browse_listings(
            brand="Toyota",
            model="Corolla",
            city="Cairo",
            page=2,
            per_page=10,
            service=mock_service,
        )

        self.assertEqual(res.page, 1)
        mock_service.get_approved_listings.assert_called_once()
        args, kwargs = mock_service.get_approved_listings.call_args
        self.assertEqual(kwargs["page"], 2)
        self.assertEqual(kwargs["per_page"], 10)
        filters = kwargs["filters"]
        self.assertEqual(filters.brand, "Toyota")
        self.assertEqual(filters.model, "Corolla")
        self.assertEqual(filters.city, "Cairo")


def sample_valid_listing_create_payload():
    return {
        "seller_name": "محمد علي",
        "seller_phone": "+201099887766",
        "seller_email": "mohamed@example.com",
        "brand": "Nissan",
        "model": "Sunny",
        "year": 2022,
        "mileage_km": 35000,
        "transmission": "automatic",
        "fuel_type": "petrol",
        "color": "فضي",
        "city": "الجيزة",
        "title_ar": "نيسان صني 2022 بحالة ممتازة",
        "title_en": "Nissan Sunny 2022 Excellent Condition",
        "financing_company": "البنك الأهلي المصري",
        "seller_compensation": 180000.0,
        "monthly_installment": 9500.0,
        "remaining_installments": 24,
        "total_remaining_amount": 228000.0,
    }


class TestGuestListingSubmission(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()

    def test_successful_guest_listing_submission(self):
        """Listing is created with user_id=None, status=pending_review, and associated financing."""
        listing_mock = MockSupabaseQuery(data=[{"id": "new-listing-101", "created_at": "2026-11-06T12:00:00Z"}])
        financing_mock = MockSupabaseQuery(data=[{"id": "new-fin-202"}])

        def table_router(table_name):
            if table_name == "listings":
                return listing_mock
            elif table_name == "financings":
                return financing_mock
            return MockSupabaseQuery()

        self.mock_db.table.side_effect = table_router

        service = ListingService(self.mock_db)
        payload = sample_valid_listing_create_payload()
        dto = ListingCreate(**payload)

        res = service.create_guest_listing(dto)

        # 1. Output verification
        self.assertIsInstance(res, ListingCreateResponse)
        self.assertEqual(res.id, "new-listing-101")
        self.assertEqual(res.status, "pending_review")
        self.assertIn("pending review", res.message)

        # 2. Database payload verification
        l_inserted = listing_mock.inserted_payload
        self.assertIsNone(l_inserted["user_id"])  # Crucial: guest user_id is NULL
        self.assertEqual(l_inserted["status"], "pending_review")
        self.assertEqual(l_inserted["seller_name"], "محمد علي")
        self.assertEqual(l_inserted["seller_phone"], "+201099887766")
        self.assertEqual(l_inserted["seller_email"], "mohamed@example.com")
        self.assertEqual(l_inserted["brand"], "Nissan")
        self.assertEqual(l_inserted["model"], "Sunny")
        self.assertEqual(l_inserted["title_ar"], "نيسان صني 2022 بحالة ممتازة")
        self.assertEqual(l_inserted["title_en"], "Nissan Sunny 2022 Excellent Condition")

        # Financing payload:
        f_inserted = financing_mock.inserted_payload
        self.assertEqual(f_inserted["listing_id"], "new-listing-101")
        self.assertEqual(f_inserted["financing_company"], "البنك الأهلي المصري")
        self.assertEqual(f_inserted["seller_compensation"], 180000.0)
        self.assertEqual(f_inserted["monthly_installment"], 9500.0)
        self.assertEqual(f_inserted["remaining_installments"], 24)
        self.assertEqual(f_inserted["total_remaining_amount"], 228000.0)
        self.assertFalse(f_inserted["is_verified"])

    def test_submission_response_never_exposes_seller_contact(self):
        """Submission response must not leak seller phone or email."""
        listing_mock = MockSupabaseQuery(data=[{"id": "new-listing-101", "created_at": "2026-11-06T12:00:00Z"}])
        financing_mock = MockSupabaseQuery(data=[{"id": "new-fin-202"}])
        self.mock_db.table.side_effect = lambda t: listing_mock if t == "listings" else financing_mock

        service = ListingService(self.mock_db)
        dto = ListingCreate(**sample_valid_listing_create_payload())
        res = service.create_guest_listing(dto)

        dumped = res.model_dump()
        dumped_str = str(dumped)
        self.assertNotIn("seller_phone", dumped)
        self.assertNotIn("seller_email", dumped)
        self.assertNotIn("+201099887766", dumped_str)
        self.assertNotIn("mohamed@example.com", dumped_str)

    def test_client_cannot_override_user_id_or_status(self):
        """Even if raw dict had user_id or status, Pydantic & service force user_id=None & status=pending_review."""
        raw = sample_valid_listing_create_payload()
        raw["user_id"] = "hacker-user-id"
        raw["status"] = "approved"

        # Pydantic ignores extra unmodeled fields
        dto = ListingCreate(**raw)
        self.assertFalse(hasattr(dto, "user_id"))
        self.assertFalse(hasattr(dto, "status"))

        listing_mock = MockSupabaseQuery(data=[{"id": "secure-id", "created_at": "2026-11-06T12:00:00Z"}])
        financing_mock = MockSupabaseQuery(data=[{"id": "fin-id"}])
        self.mock_db.table.side_effect = lambda t: listing_mock if t == "listings" else financing_mock

        service = ListingService(self.mock_db)
        service.create_guest_listing(dto)

        self.assertIsNone(listing_mock.inserted_payload["user_id"])
        self.assertEqual(listing_mock.inserted_payload["status"], "pending_review")

    def test_financing_insertion_failure_triggers_compensating_rollback(self):
        """When financing insertion fails, the created listing must be deleted (compensating rollback)."""
        listing_mock = MockSupabaseQuery(data=[{"id": "orphaned-listing-id", "created_at": "2026-11-06T12:00:00Z"}])
        financing_mock = MagicMock()
        financing_mock.insert.side_effect = Exception("Supabase DB connection lost during financing insert")

        self.mock_db.table.side_effect = lambda t: listing_mock if t == "listings" else financing_mock

        service = ListingService(self.mock_db)
        dto = ListingCreate(**sample_valid_listing_create_payload())

        with self.assertRaises(DatabaseOperationError):
            service.create_guest_listing(dto)

        # Assert rollback delete was called for the orphaned listing id
        self.assertTrue(listing_mock.is_delete)
        self.assertIn(("eq", "id", "orphaned-listing-id"), listing_mock.applied_filters)

    def test_compensating_rollback_failure_handling(self):
        """If compensating rollback delete also fails, it logs critical error and raises DatabaseOperationError."""
        listing_mock = MagicMock()
        insert_res = MagicMock()
        insert_res.data = [{"id": "failed-delete-id", "created_at": "2026-11-06T12:00:00Z"}]
        listing_mock.insert.return_value.execute.return_value = insert_res
        listing_mock.delete.return_value.eq.return_value.execute.side_effect = Exception("Delete failed!")

        financing_mock = MagicMock()
        financing_mock.insert.return_value.execute.side_effect = Exception("Financing insert failed!")

        self.mock_db.table.side_effect = lambda t: listing_mock if t == "listings" else financing_mock

        service = ListingService(self.mock_db)
        dto = ListingCreate(**sample_valid_listing_create_payload())

        with self.assertRaises(DatabaseOperationError):
            service.create_guest_listing(dto)

    def test_listing_insertion_failure(self):
        """If listing insertion fails, raises DatabaseOperationError without inserting financing."""
        listing_mock = MagicMock()
        listing_mock.insert.side_effect = Exception("DB error on listings insert")
        financing_mock = MagicMock()

        self.mock_db.table.side_effect = lambda t: listing_mock if t == "listings" else financing_mock

        service = ListingService(self.mock_db)
        dto = ListingCreate(**sample_valid_listing_create_payload())

        with self.assertRaises(DatabaseOperationError):
            service.create_guest_listing(dto)

        financing_mock.insert.assert_not_called()

    def test_validation_missing_seller_name(self):
        raw = sample_valid_listing_create_payload()
        raw["seller_name"] = ""
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_short_seller_phone(self):
        raw = sample_valid_listing_create_payload()
        raw["seller_phone"] = "123"  # too short
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_optional_email_format(self):
        raw = sample_valid_listing_create_payload()
        raw["seller_email"] = None  # Optional is valid
        dto = ListingCreate(**raw)
        self.assertIsNone(dto.seller_email)

        raw["seller_email"] = "not-an-email"
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_year_minimum_2000(self):
        raw = sample_valid_listing_create_payload()
        raw["year"] = 1999
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

        raw["year"] = 2000
        dto = ListingCreate(**raw)
        self.assertEqual(dto.year, 2000)

    def test_validation_negative_mileage(self):
        raw = sample_valid_listing_create_payload()
        raw["mileage_km"] = -1
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_invalid_transmission(self):
        raw = sample_valid_listing_create_payload()
        raw["transmission"] = "semi-automatic"
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_invalid_fuel_type(self):
        raw = sample_valid_listing_create_payload()
        raw["fuel_type"] = "hydrogen"
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_missing_titles(self):
        raw = sample_valid_listing_create_payload()
        raw["title_ar"] = "a"  # min_length 2
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_non_positive_monthly_installment(self):
        raw = sample_valid_listing_create_payload()
        raw["monthly_installment"] = 0
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

        raw["monthly_installment"] = -500
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_non_positive_remaining_installments(self):
        raw = sample_valid_listing_create_payload()
        raw["remaining_installments"] = 0
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_negative_seller_compensation(self):
        raw = sample_valid_listing_create_payload()
        raw["seller_compensation"] = -100
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_validation_negative_total_remaining_amount(self):
        raw = sample_valid_listing_create_payload()
        raw["total_remaining_amount"] = -100
        with self.assertRaises(ValidationError):
            ListingCreate(**raw)

    def test_route_submit_listing_success_201(self):
        """Route returns 201 Created and ListingCreateResponse bound to authenticated user."""
        from app.api.routes.listings import submit_listing
        from app.core.security import AuthenticatedUser

        mock_service = MagicMock()
        mock_service.create_listing.return_value = ListingCreateResponse(
            id="route-created-id",
            status="pending_review",
            message="Listing submitted successfully and is pending review.",
            created_at=datetime(2026, 11, 6, 12, 0, 0),
        )
        seller_user = AuthenticatedUser(id="seller-123", email="seller@example.com", role="seller")

        dto = ListingCreate(**sample_valid_listing_create_payload())
        res = submit_listing(dto, current_user=seller_user, service=mock_service)

        self.assertIsInstance(res, ListingCreateResponse)
        self.assertEqual(res.id, "route-created-id")
        self.assertEqual(res.status, "pending_review")
        mock_service.create_listing.assert_called_once_with(dto, user_id="seller-123")

    def test_route_submit_listing_500_on_database_error(self):
        """Route returns 500 when DatabaseOperationError is raised."""
        from app.api.routes.listings import submit_listing
        from app.core.security import AuthenticatedUser
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_service.create_listing.side_effect = DatabaseOperationError("DB down")
        seller_user = AuthenticatedUser(id="seller-123", email="seller@example.com", role="seller")

        dto = ListingCreate(**sample_valid_listing_create_payload())
        with self.assertRaises(HTTPException) as ctx:
            submit_listing(dto, current_user=seller_user, service=mock_service)

        self.assertEqual(ctx.exception.status_code, 500)
        self.assertIn("Failed to submit listing", ctx.exception.detail)

    def test_authenticated_listing_creation_sets_user_id(self):
        """create_listing binds user_id to the verified Supabase user ID."""
        listing_mock = MockSupabaseQuery(data=[{"id": "auth-list-1", "created_at": "2026-12-04T10:00:00Z"}])
        financing_mock = MockSupabaseQuery(data=[{"id": "fin-1"}])
        self.mock_db.table.side_effect = lambda t: listing_mock if t == "listings" else financing_mock

        service = ListingService(self.mock_db)
        dto = ListingCreate(**sample_valid_listing_create_payload())
        res = service.create_listing(dto, user_id="auth-user-999")

        self.assertEqual(res.id, "auth-list-1")
        self.assertEqual(listing_mock.inserted_payload["user_id"], "auth-user-999")
        self.assertEqual(listing_mock.inserted_payload["status"], "pending_payment")
        self.assertEqual(listing_mock.inserted_payload["payment_status"], "unpaid")

    def test_my_listings_filters_by_authenticated_user_id(self):
        """get_my_listings restricts results to user_id and exposes verification_note for seller."""
        record = sample_db_listing(listing_id="my-car-1", status="rejected")
        record["user_id"] = "seller-abc"
        mock_query = MockSupabaseQuery(data=[record], count=1)
        self.mock_db.table.return_value = mock_query

        service = ListingService(self.mock_db)
        res = service.get_my_listings(user_id="seller-abc", page=1, per_page=20)

        self.assertIn(("eq", "user_id", "seller-abc"), mock_query.applied_filters)
        self.assertEqual(res.total, 1)
        self.assertEqual(res.items[0].status, "rejected")
        self.assertEqual(res.items[0].verification_note, "Confidential internal risk evaluation")

    def test_my_listing_detail_enforces_ownership_404(self):
        """get_my_listing_by_id returns None when listing does not belong to current user."""
        from app.api.routes.listings import get_my_listing_detail
        from app.core.security import AuthenticatedUser
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_service.get_my_listing_by_id.return_value = None
        other_user = AuthenticatedUser(id="other-seller", email="other@example.com", role="seller")

        with self.assertRaises(HTTPException) as ctx:
            get_my_listing_detail("car-owned-by-someone-else", current_user=other_user, service=mock_service)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_normalize_egyptian_phone_and_whatsapp_url(self):
        """Egyptian local & international numbers normalize properly and build wa.me link."""
        from app.services.listings import normalize_egyptian_phone

        self.assertEqual(normalize_egyptian_phone("01159125312"), "+201159125312")
        self.assertEqual(normalize_egyptian_phone("010 1234-5678"), "+201012345678")
        self.assertEqual(normalize_egyptian_phone("+201223344556"), "+201223344556")
        self.assertEqual(normalize_egyptian_phone("00201551122334"), "+201551122334")
        self.assertIsNone(normalize_egyptian_phone("123"))
        self.assertIsNone(normalize_egyptian_phone(""))

        # Approved listing returns valid wa.me URL
        approved_rec = sample_db_listing(listing_id="10b1c87e-9023-41a8-a194-1e22737b4697", status="approved")
        approved_rec["seller_phone"] = "01159125312"
        self.mock_db.table.return_value = MockSupabaseQuery(data=[approved_rec])

        service = ListingService(self.mock_db)
        wa = service.get_whatsapp_contact("10b1c87e-9023-41a8-a194-1e22737b4697", lang="ar")
        self.assertIsNotNone(wa)
        self.assertTrue(wa.available)
        self.assertTrue(wa.whatsapp_url.startswith("https://wa.me/201159125312?text="))

        # Pending listing must return None (404 in route)
        pending_rec = sample_db_listing(listing_id="pending-1", status="pending_review")
        self.mock_db.table.return_value = MockSupabaseQuery(data=[pending_rec])
        self.assertIsNone(service.get_whatsapp_contact("pending-1", lang="ar"))

        # Missing phone returns available=False
        no_phone_rec = sample_db_listing(listing_id="no-phone", status="approved")
        no_phone_rec["seller_phone"] = ""
        self.mock_db.table.return_value = MockSupabaseQuery(data=[no_phone_rec])
        wa_missing = service.get_whatsapp_contact("no-phone", lang="en")
        self.assertIsNotNone(wa_missing)
        self.assertFalse(wa_missing.available)
        self.assertIsNone(wa_missing.whatsapp_url)


if __name__ == "__main__":
    unittest.main()
