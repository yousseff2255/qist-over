"""
Qest Awfar - Phase 4 Authentication & Admin Management Tests

Verifies:
- Token authentication via Supabase Auth (Bearer token).
- Role verification from public.users table.
- Rejection of missing/invalid tokens (HTTP 401).
- Role enforcement: seller gets 403 on admin routes, admin gets access.
- Client cannot override role or identity.
- Admin listings management:
    - List pending_review listings (includes seller contact).
    - Non-pending listings excluded from pending browse.
    - Full listing review details (seller phone/email, full financing).
    - Approve listing: status -> 'approved', financings.is_verified -> True.
    - Reject listing: requires non-empty reason, status -> 'rejected', note saved.
    - Rejection reason validation (empty -> 422).
    - Missing listing returns 404.
    - Sold listing cannot be approved or rejected (409 Conflict).
    - Repeated approval/rejection idempotent/graceful.
    - Database failure returns safe 500 error.
Compatible with pytest and standard unittest.
"""

import unittest
from datetime import datetime
from unittest.mock import MagicMock
from uuid import uuid4

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError

from app.api.routes.admin import (
    approve_listing,
    get_listing_review_details,
    list_pending_listings,
    reject_listing,
)
from app.core.security import AuthenticatedUser, get_current_user, require_admin
from app.schemas.admin import (
    AdminActionResponse,
    AdminApproveRequest,
    AdminListingDetail,
    AdminListingListResponse,
    AdminRejectRequest,
)
from app.services.admin import (
    AdminListingService,
    DatabaseOperationError,
    InvalidStateTransitionError,
    ListingNotFoundError,
)


class MockPostgrestBuilder:
    def __init__(self, data=None, count=None):
        self._data = data if data is not None else []
        self._count = count if count is not None else len(self._data)
        self.applied_filters = []
        self.applied_select = None
        self.applied_range = None
        self.updated_payload = None

    def select(self, *args, **kwargs):
        self.applied_select = args
        return self

    def eq(self, col, val):
        self.applied_filters.append(("eq", col, val))
        return self

    def order(self, *args, **kwargs):
        return self

    def range(self, start, end):
        self.applied_range = (start, end)
        return self

    def update(self, payload):
        self.updated_payload = payload
        return self

    def execute(self):
        res = MagicMock()
        res.data = self._data
        res.count = self._count
        return res


def sample_db_pending_listing(listing_id=None):
    lid = listing_id or str(uuid4())
    return {
        "id": lid,
        "user_id": "seller-uuid-1",
        "status": "pending_review",
        "payment_status": "paid",
        "seller_name": "كريم أحمد",
        "seller_phone": "+201099887766",
        "seller_email": "karim@example.com",
        "brand": "Kia",
        "model": "Sportage",
        "year": 2023,
        "mileage_km": 15000,
        "city": "القاهرة",
        "transmission": "automatic",
        "fuel_type": "petrol",
        "color": "أسود",
        "title_ar": "كيا سبورتاج 2023 الفئة الأعلى",
        "title_en": "Kia Sportage 2023 Top Line",
        "created_at": "2026-11-06T12:00:00Z",
        "updated_at": "2026-11-06T12:00:00Z",
        "status_updated_at": None,
        "financings": {
            "id": "fin-1",
            "listing_id": lid,
            "financing_company": "بنك مصر",
            "seller_compensation": 300000.0,
            "monthly_installment": 15000.0,
            "remaining_installments": 36,
            "total_remaining_amount": 540000.0,
            "is_verified": False,
            "verification_note": None,
            "verified_by": None,
            "verified_at": None,
        },
        "car_images": [
            {"storage_path": "listings/kia/front.jpg", "is_primary": True, "display_order": 0}
        ],
    }


class TestAuthenticationAndAuthorization(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()

    def test_missing_access_token_raises_401(self):
        """Missing credentials header raises HTTP 401."""
        with self.assertRaises(HTTPException) as ctx:
            get_current_user(credentials=None, db=self.mock_db)
        self.assertEqual(ctx.exception.status_code, 401)
        self.assertIn("Missing authentication credentials", ctx.exception.detail)

    def test_invalid_access_token_raises_401(self):
        """Invalid token rejected by Supabase Auth raises HTTP 401."""
        self.mock_db.auth.get_user.side_effect = Exception("Invalid JWT signature")
        creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="bad-token")

        with self.assertRaises(HTTPException) as ctx:
            get_current_user(credentials=creds, db=self.mock_db)
        self.assertEqual(ctx.exception.status_code, 401)
        self.assertIn("Invalid or expired authentication token", ctx.exception.detail)

    def test_valid_seller_token_authenticates_seller(self):
        """Valid token maps to authenticated user with role from public.users table."""
        user_mock = MagicMock(id="seller-uuid", email="seller@qestawfar.com")
        self.mock_db.auth.get_user.return_value = MagicMock(user=user_mock)
        users_table = MockPostgrestBuilder(data=[{"id": "seller-uuid", "role": "seller"}])
        self.mock_db.table.return_value = users_table

        creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="valid-seller-token")
        auth_user = get_current_user(credentials=creds, db=self.mock_db)

        self.assertIsInstance(auth_user, AuthenticatedUser)
        self.assertEqual(auth_user.id, "seller-uuid")
        self.assertEqual(auth_user.role, "seller")
        self.assertFalse(auth_user.is_admin)

    def test_seller_accessing_admin_endpoint_raises_403(self):
        """Registered seller with role='seller' is forbidden from admin endpoints."""
        seller_user = AuthenticatedUser(id="seller-uuid", email="seller@example.com", role="seller")
        with self.assertRaises(HTTPException) as ctx:
            require_admin(current_user=seller_user)
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("Admin access required", ctx.exception.detail)

    def test_admin_accessing_admin_endpoint_allowed(self):
        """User with role='admin' passes require_admin check."""
        admin_user = AuthenticatedUser(id="admin-uuid", email="admin@qestawfar.com", role="admin")
        res = require_admin(current_user=admin_user)
        self.assertEqual(res.id, "admin-uuid")
        self.assertTrue(res.is_admin)

    def test_client_cannot_override_role(self):
        """Role is strictly sourced from public.users table; cannot be client-supplied."""
        user_mock = MagicMock(id="attacker-uuid", email="attacker@qestawfar.com")
        self.mock_db.auth.get_user.return_value = MagicMock(user=user_mock)
        # DB reports attacker has role='seller'
        users_table = MockPostgrestBuilder(data=[{"id": "attacker-uuid", "role": "seller"}])
        self.mock_db.table.return_value = users_table

        creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="attacker-token")
        auth_user = get_current_user(credentials=creds, db=self.mock_db)

        self.assertEqual(auth_user.role, "seller")
        self.assertFalse(auth_user.is_admin)


class TestAdminListingService(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()
        self.service = AdminListingService(self.mock_db)

    def test_pending_listings_retrieval(self):
        """Admin can list pending listings and receives seller contact info."""
        record = sample_db_pending_listing("list-pending-1")
        listings_table = MockPostgrestBuilder(data=[record], count=1)
        self.mock_db.table.return_value = listings_table

        res = self.service.get_pending_listings(page=1, per_page=12)

        self.assertIsInstance(res, AdminListingListResponse)
        self.assertEqual(res.total, 1)
        self.assertEqual(len(res.items), 1)

        item = res.items[0]
        self.assertEqual(item.id, "list-pending-1")
        self.assertEqual(item.status, "pending_review")
        # Critical for admin: seller contact must be present
        self.assertEqual(item.seller.name, "كريم أحمد")
        self.assertEqual(item.seller.phone, "+201099887766")
        self.assertEqual(item.seller.email, "karim@example.com")
        # Financing details
        self.assertEqual(item.financing.seller_compensation, 300000.0)
        self.assertEqual(item.financing.financing_company, "بنك مصر")

        # Verify PostgREST filtered by status = pending_review
        self.assertIn(("eq", "status", "pending_review"), listings_table.applied_filters)

    def test_get_listing_detail_success(self):
        """Admin can retrieve complete review details for any listing."""
        record = sample_db_pending_listing("list-detail-1")
        listings_table = MockPostgrestBuilder(data=[record], count=1)
        self.mock_db.table.return_value = listings_table

        detail = self.service.get_listing_detail("list-detail-1")
        self.assertIsNotNone(detail)
        self.assertIsInstance(detail, AdminListingDetail)
        self.assertEqual(detail.id, "list-detail-1")
        self.assertEqual(detail.seller.phone, "+201099887766")

    def test_get_listing_detail_not_found_returns_none(self):
        """Non-existent listing returns None."""
        listings_table = MockPostgrestBuilder(data=[])
        self.mock_db.table.return_value = listings_table

        detail = self.service.get_listing_detail("non-existent-id")
        self.assertIsNone(detail)

    def test_approve_listing_success(self):
        """Approving listing sets status='approved' and financings.is_verified=True."""
        record = sample_db_pending_listing("list-to-approve")
        listings_table = MockPostgrestBuilder(data=[record])
        financings_table = MockPostgrestBuilder(data=[{"id": "fin-1"}])

        def table_router(name):
            if name == "listings":
                return listings_table
            elif name == "financings":
                return financings_table
            return MockPostgrestBuilder()

        self.mock_db.table.side_effect = table_router

        res = self.service.approve_listing(
            listing_id="list-to-approve",
            admin_id="admin-123",
            note="Verified contract and bank statement.",
        )

        self.assertIsInstance(res, AdminActionResponse)
        self.assertEqual(res.status, "approved")
        self.assertEqual(res.verification_note, "Verified contract and bank statement.")

        # Check updates in mock database
        self.assertEqual(listings_table.updated_payload["status"], "approved")
        self.assertIn("status_updated_at", listings_table.updated_payload)

        self.assertTrue(financings_table.updated_payload["is_verified"])
        self.assertEqual(financings_table.updated_payload["verified_by"], "admin-123")
        self.assertEqual(financings_table.updated_payload["verification_note"], "Verified contract and bank statement.")

    def test_reject_listing_success(self):
        """Rejecting listing sets status='rejected' and records reason in financings."""
        record = sample_db_pending_listing("list-to-reject")
        listings_table = MockPostgrestBuilder(data=[record])
        financings_table = MockPostgrestBuilder(data=[{"id": "fin-1"}])

        self.mock_db.table.side_effect = lambda t: listings_table if t == "listings" else financings_table

        res = self.service.reject_listing(
            listing_id="list-to-reject",
            admin_id="admin-123",
            rejection_reason="Unclear photos and missing installment balance.",
        )

        self.assertIsInstance(res, AdminActionResponse)
        self.assertEqual(res.status, "rejected")
        self.assertIn("Unclear photos", res.verification_note)

        # Check database updates
        self.assertEqual(listings_table.updated_payload["status"], "rejected")
        self.assertFalse(financings_table.updated_payload["is_verified"])

    def test_cannot_approve_listing_with_unverified_payment(self):
        """Listing cannot enter approval if payment_status != 'paid'."""
        record = sample_db_pending_listing("unpaid-listing")
        record["payment_status"] = "pending_verification"
        listings_table = MockPostgrestBuilder(data=[record])
        self.mock_db.table.return_value = listings_table

        with self.assertRaises(InvalidStateTransitionError):
            self.service.approve_listing(listing_id="unpaid-listing", admin_id="admin-1")
        self.assertEqual(
            financings_table.updated_payload["verification_note"],
            "Rejected: Unclear photos and missing installment balance."
        )

    def test_sold_listing_cannot_be_approved(self):
        """State transition protection: Sold listing cannot be approved."""
        record = sample_db_pending_listing("sold-listing")
        record["status"] = "sold"
        listings_table = MockPostgrestBuilder(data=[record])
        self.mock_db.table.return_value = listings_table

        with self.assertRaises(InvalidStateTransitionError):
            self.service.approve_listing(listing_id="sold-listing", admin_id="admin-1")

    def test_sold_listing_cannot_be_rejected(self):
        """State transition protection: Sold listing cannot be rejected."""
        record = sample_db_pending_listing("sold-listing")
        record["status"] = "sold"
        listings_table = MockPostgrestBuilder(data=[record])
        self.mock_db.table.return_value = listings_table

        with self.assertRaises(InvalidStateTransitionError):
            self.service.reject_listing(listing_id="sold-listing", admin_id="admin-1", rejection_reason="too late")

    def test_approved_listing_cannot_be_approved_twice_or_rejected(self):
        """Prevent duplicate approval or direct rejection of already-approved listing."""
        record = sample_db_pending_listing("approved-listing")
        record["status"] = "approved"
        listings_table = MockPostgrestBuilder(data=[record])
        self.mock_db.table.return_value = listings_table

        with self.assertRaises(InvalidStateTransitionError):
            self.service.approve_listing(listing_id="approved-listing", admin_id="admin-1")

        with self.assertRaises(InvalidStateTransitionError):
            self.service.reject_listing(listing_id="approved-listing", admin_id="admin-1", rejection_reason="duplicate")

    def test_remove_approved_listing_success(self):
        """Explicit remove action unpublishes an approved listing with reason."""
        record = sample_db_pending_listing("approved-to-remove")
        record["status"] = "approved"
        listings_table = MockPostgrestBuilder(data=[record])
        financings_table = MockPostgrestBuilder(data=[{"id": "fin-1"}])
        self.mock_db.table.side_effect = lambda t: listings_table if t == "listings" else financings_table

        res = self.service.remove_approved_listing(
            listing_id="approved-to-remove",
            admin_id="admin-1",
            reason="Seller sold offline",
        )
        self.assertEqual(res.status, "rejected")
        self.assertIn("Removed from marketplace: Seller sold offline", res.verification_note)
        self.assertEqual(listings_table.updated_payload["status"], "rejected")
        self.assertFalse(financings_table.updated_payload["is_verified"])

    def test_cannot_approve_listing_with_unverified_payment(self):
        """Listing cannot enter approval if payment_status != 'paid'."""
        record = sample_db_pending_listing("unpaid-listing")
        record["payment_status"] = "pending_verification"
        listings_table = MockPostgrestBuilder(data=[record])
        self.mock_db.table.return_value = listings_table

        with self.assertRaises(InvalidStateTransitionError):
            self.service.approve_listing(listing_id="unpaid-listing", admin_id="admin-1")

    def test_approve_missing_listing_raises_404(self):
        """Approving non-existent listing raises ListingNotFoundError."""
        listings_table = MockPostgrestBuilder(data=[])
        self.mock_db.table.return_value = listings_table

        with self.assertRaises(ListingNotFoundError):
            self.service.approve_listing(listing_id="missing-id", admin_id="admin-1")


class TestAdminAPIRoutes(unittest.TestCase):
    def setUp(self):
        self.mock_service = MagicMock()
        self.admin_user = AuthenticatedUser(id="admin-1", email="admin@qestawfar.com", role="admin")

    def test_route_list_pending_listings(self):
        self.mock_service.get_pending_listings.return_value = AdminListingListResponse(
            items=[], total=0, page=1, per_page=12, total_pages=0
        )
        res = list_pending_listings(page=1, per_page=12, admin_user=self.admin_user, service=self.mock_service)
        self.assertEqual(res.total, 0)
        self.mock_service.get_pending_listings.assert_called_once_with(page=1, per_page=12)

    def test_route_get_listing_details_404(self):
        self.mock_service.get_listing_detail.return_value = None
        with self.assertRaises(HTTPException) as ctx:
            get_listing_review_details("missing-id", admin_user=self.admin_user, service=self.mock_service)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_route_reject_validation_empty_reason(self):
        """Pydantic rejects empty rejection reason with ValidationError (422 in API)."""
        with self.assertRaises(ValidationError):
            AdminRejectRequest(rejection_reason="")

    def test_route_reject_listing_409_on_sold(self):
        self.mock_service.reject_listing.side_effect = InvalidStateTransitionError("Cannot reject sold listing.")
        req = AdminRejectRequest(rejection_reason="Duplicate")
        with self.assertRaises(HTTPException) as ctx:
            reject_listing("sold-id", payload=req, admin_user=self.admin_user, service=self.mock_service)
        self.assertEqual(ctx.exception.status_code, 409)

    def test_route_approve_listing_500_on_db_error(self):
        self.mock_service.approve_listing.side_effect = DatabaseOperationError("DB timeout")
        with self.assertRaises(HTTPException) as ctx:
            approve_listing("list-1", payload=None, admin_user=self.admin_user, service=self.mock_service)
        self.assertEqual(ctx.exception.status_code, 500)


if __name__ == "__main__":
    unittest.main()
