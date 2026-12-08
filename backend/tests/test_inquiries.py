"""
Qest Awfar - Phase 3 Inquiries Unit & API Tests

Verifies:
- Successful guest inquiry submission.
- Associated with the correct listing UUID.
- Server-side assignment: source = 'guest', status = 'new'.
- Rejection scenarios:
    - Missing listing returns HTTP 404.
    - Pending listing rejected with HTTP 409.
    - Rejected listing rejected with HTTP 409.
    - Sold listing rejected with HTTP 409.
- Validation rules (HTTP 422):
    - Invalid listing UUID.
    - Missing/empty buyer name.
    - Short/invalid phone number.
    - Invalid email format.
    - Empty message or oversized message (> 2000 chars).
- Security & privacy boundaries:
    - Client cannot override status or source.
    - Buyer contact information (phone/email) is NEVER returned in response.
- Error handling:
    - Database insertion failure returns HTTP 500.
- Endpoint is publicly accessible without authentication.
Compatible with pytest and standard unittest.
"""

import unittest
from datetime import datetime
from unittest.mock import MagicMock
from uuid import uuid4

from fastapi import HTTPException
from pydantic import ValidationError

from app.api.routes.inquiries import submit_inquiry
from app.schemas.inquiries import InquiryCreate, InquiryCreateResponse
from app.services.inquiries import (
    DatabaseOperationError,
    InquiryService,
    ListingNotApprovedError,
    ListingNotFoundError,
)


class MockSupabaseQuery:
    """Mock builder for Supabase PostgREST query chaining."""

    def __init__(self, data=None):
        self._data = data if data is not None else []
        self.inserted_payload = None
        self.applied_filters = []
        self.applied_select = None

    def select(self, *args, **kwargs):
        self.applied_select = args
        return self

    def insert(self, payload):
        self.inserted_payload = payload
        return self

    def eq(self, column, value):
        self.applied_filters.append(("eq", column, value))
        return self

    def execute(self):
        res = MagicMock()
        res.data = self._data
        return res


def sample_valid_inquiry_payload(listing_id=None):
    return {
        "listing_id": listing_id or str(uuid4()),
        "buyer_name": "سارة إبراهيم",
        "buyer_phone": "+201011223344",
        "buyer_email": "sara@example.com",
        "message": "مهتمة بالسيارة وأرغب في معرفة تفاصيل الفحص وموافقة البنك.",
    }


class TestInquiryService(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()
        self.service = InquiryService(self.mock_db)

    def test_successful_guest_inquiry_submission(self):
        """Inquiry created successfully for an approved listing with server-assigned source and status."""
        valid_listing_id = str(uuid4())
        listing_query = MockSupabaseQuery(data=[{"id": valid_listing_id, "status": "approved"}])
        inquiry_query = MockSupabaseQuery(data=[{
            "id": "inq-12345",
            "listing_id": valid_listing_id,
            "status": "new",
            "created_at": "2026-11-06T15:00:00Z"
        }])

        def table_router(name):
            if name == "listings":
                return listing_query
            elif name == "inquiries":
                return inquiry_query
            return MockSupabaseQuery()

        self.mock_db.table.side_effect = table_router

        dto = InquiryCreate(**sample_valid_inquiry_payload(valid_listing_id))
        res = self.service.submit_inquiry(
            dto,
            client_ip="192.168.1.50",
            user_agent="Mozilla/5.0 TestBrowser",
        )

        # 1. Output verification
        self.assertIsInstance(res, InquiryCreateResponse)
        self.assertEqual(res.id, "inq-12345")
        self.assertEqual(res.listing_id, valid_listing_id)
        self.assertEqual(res.status, "new")
        self.assertIn("successfully", res.message)

        # 2. Database payload verification
        inserted = inquiry_query.inserted_payload
        self.assertEqual(inserted["listing_id"], valid_listing_id)
        self.assertEqual(inserted["source"], "guest")  # Server-assigned
        self.assertEqual(inserted["status"], "new")    # Server-assigned
        self.assertEqual(inserted["guest_name"], "سارة إبراهيم")
        self.assertEqual(inserted["guest_phone"], "+201011223344")
        self.assertEqual(inserted["guest_email"], "sara@example.com")
        self.assertEqual(inserted["message"], "مهتمة بالسيارة وأرغب في معرفة تفاصيل الفحص وموافقة البنك.")
        self.assertIsNone(inserted["authenticated_user_id"])
        self.assertEqual(inserted["ip_address"], "192.168.1.50")
        self.assertEqual(inserted["user_agent"], "Mozilla/5.0 TestBrowser")

    def test_missing_listing_raises_listing_not_found(self):
        """Inquiry for a non-existent listing raises ListingNotFoundError (404 in API)."""
        listing_query = MockSupabaseQuery(data=[])  # Listing not found
        self.mock_db.table.return_value = listing_query

        dto = InquiryCreate(**sample_valid_inquiry_payload())
        with self.assertRaises(ListingNotFoundError):
            self.service.submit_inquiry(dto)

    def test_pending_listing_rejected(self):
        """Inquiry for a pending_review listing raises ListingNotApprovedError (409 in API)."""
        lid = str(uuid4())
        listing_query = MockSupabaseQuery(data=[{"id": lid, "status": "pending_review"}])
        self.mock_db.table.return_value = listing_query

        dto = InquiryCreate(**sample_valid_inquiry_payload(lid))
        with self.assertRaises(ListingNotApprovedError) as ctx:
            self.service.submit_inquiry(dto)
        self.assertEqual(ctx.exception.current_status, "pending_review")

    def test_rejected_listing_rejected(self):
        """Inquiry for a rejected listing raises ListingNotApprovedError."""
        lid = str(uuid4())
        listing_query = MockSupabaseQuery(data=[{"id": lid, "status": "rejected"}])
        self.mock_db.table.return_value = listing_query

        dto = InquiryCreate(**sample_valid_inquiry_payload(lid))
        with self.assertRaises(ListingNotApprovedError) as ctx:
            self.service.submit_inquiry(dto)
        self.assertEqual(ctx.exception.current_status, "rejected")

    def test_sold_listing_rejected(self):
        """Inquiry for a sold listing raises ListingNotApprovedError."""
        lid = str(uuid4())
        listing_query = MockSupabaseQuery(data=[{"id": lid, "status": "sold"}])
        self.mock_db.table.return_value = listing_query

        dto = InquiryCreate(**sample_valid_inquiry_payload(lid))
        with self.assertRaises(ListingNotApprovedError) as ctx:
            self.service.submit_inquiry(dto)
        self.assertEqual(ctx.exception.current_status, "sold")

    def test_client_cannot_override_status_or_source(self):
        """Even if payload had extra keys, client cannot tamper with status or source."""
        raw = sample_valid_inquiry_payload()
        raw["status"] = "contacted"
        raw["source"] = "admin"
        raw["authenticated_user_id"] = str(uuid4())

        # Pydantic ignores extra unmodeled fields
        dto = InquiryCreate(**raw)
        self.assertFalse(hasattr(dto, "status"))
        self.assertFalse(hasattr(dto, "source"))

        lid = str(dto.listing_id)
        listing_query = MockSupabaseQuery(data=[{"id": lid, "status": "approved"}])
        inquiry_query = MockSupabaseQuery(data=[{"id": "inq-1", "listing_id": lid, "status": "new"}])
        self.mock_db.table.side_effect = lambda t: listing_query if t == "listings" else inquiry_query

        self.service.submit_inquiry(dto)

        # Service must enforce guest and new
        self.assertEqual(inquiry_query.inserted_payload["source"], "guest")
        self.assertEqual(inquiry_query.inserted_payload["status"], "new")
        self.assertIsNone(inquiry_query.inserted_payload["authenticated_user_id"])

    def test_buyer_contact_info_not_returned_in_response(self):
        """CRITICAL SECURITY: Inquiries response must not return buyer phone or email."""
        lid = str(uuid4())
        listing_query = MockSupabaseQuery(data=[{"id": lid, "status": "approved"}])
        inquiry_query = MockSupabaseQuery(data=[{"id": "inq-sec", "listing_id": lid, "status": "new"}])
        self.mock_db.table.side_effect = lambda t: listing_query if t == "listings" else inquiry_query

        dto = InquiryCreate(**sample_valid_inquiry_payload(lid))
        res = self.service.submit_inquiry(dto)

        dumped = res.model_dump()
        dumped_str = str(dumped)

        self.assertNotIn("buyer_phone", dumped)
        self.assertNotIn("buyer_email", dumped)
        self.assertNotIn("guest_phone", dumped)
        self.assertNotIn("guest_email", dumped)
        self.assertNotIn("+201011223344", dumped_str)
        self.assertNotIn("sara@example.com", dumped_str)

    def test_database_insertion_failure(self):
        """Database error on insert raises DatabaseOperationError."""
        lid = str(uuid4())
        listing_query = MockSupabaseQuery(data=[{"id": lid, "status": "approved"}])
        inquiry_query = MagicMock()
        inquiry_query.insert.side_effect = Exception("Supabase insert connection timeout")
        self.mock_db.table.side_effect = lambda t: listing_query if t == "listings" else inquiry_query

        dto = InquiryCreate(**sample_valid_inquiry_payload(lid))
        with self.assertRaises(DatabaseOperationError):
            self.service.submit_inquiry(dto)


class TestInquiryValidation(unittest.TestCase):
    """Pydantic request model validation unit tests."""

    def test_invalid_listing_uuid(self):
        raw = sample_valid_inquiry_payload()
        raw["listing_id"] = "not-a-valid-uuid"
        with self.assertRaises(ValidationError):
            InquiryCreate(**raw)

    def test_missing_buyer_name(self):
        raw = sample_valid_inquiry_payload()
        raw["buyer_name"] = ""
        with self.assertRaises(ValidationError):
            InquiryCreate(**raw)

    def test_invalid_phone_number(self):
        raw = sample_valid_inquiry_payload()
        raw["buyer_phone"] = "123"  # too short (< 7)
        with self.assertRaises(ValidationError):
            InquiryCreate(**raw)

    def test_invalid_email(self):
        raw = sample_valid_inquiry_payload()
        raw["buyer_email"] = "not-an-email"
        with self.assertRaises(ValidationError):
            InquiryCreate(**raw)

    def test_optional_email_none_is_valid(self):
        raw = sample_valid_inquiry_payload()
        raw["buyer_email"] = None
        dto = InquiryCreate(**raw)
        self.assertIsNone(dto.buyer_email)

    def test_empty_message(self):
        raw = sample_valid_inquiry_payload()
        raw["message"] = ""
        with self.assertRaises(ValidationError):
            InquiryCreate(**raw)

    def test_oversized_message(self):
        raw = sample_valid_inquiry_payload()
        raw["message"] = "x" * 2001  # exceeds max 2000
        with self.assertRaises(ValidationError):
            InquiryCreate(**raw)


class TestInquiryAPIRoute(unittest.TestCase):
    """API Route integration tests for POST /api/v1/inquiries."""

    def test_route_submit_inquiry_success_201(self):
        """Route returns 201 Created and InquiryCreateResponse."""
        mock_service = MagicMock()
        mock_service.submit_inquiry.return_value = InquiryCreateResponse(
            id="inq-api-99",
            listing_id=str(uuid4()),
            status="new",
            message="Inquiry submitted successfully.",
            created_at=datetime(2026, 11, 6, 12, 0, 0),
        )
        mock_request = MagicMock()
        mock_request.client.host = "127.0.0.1"
        mock_request.headers.get.return_value = "TestAgent"

        dto = InquiryCreate(**sample_valid_inquiry_payload())
        res = submit_inquiry(dto, request=mock_request, service=mock_service)

        self.assertIsInstance(res, InquiryCreateResponse)
        self.assertEqual(res.id, "inq-api-99")
        self.assertEqual(res.status, "new")

    def test_route_missing_listing_returns_404(self):
        """Route translates ListingNotFoundError to HTTP 404."""
        mock_service = MagicMock()
        mock_service.submit_inquiry.side_effect = ListingNotFoundError("Listing not found")
        mock_request = MagicMock()

        dto = InquiryCreate(**sample_valid_inquiry_payload())
        with self.assertRaises(HTTPException) as ctx:
            submit_inquiry(dto, request=mock_request, service=mock_service)

        self.assertEqual(ctx.exception.status_code, 404)

    def test_route_unapproved_listing_returns_409(self):
        """Route translates ListingNotApprovedError to HTTP 409 Conflict."""
        mock_service = MagicMock()
        mock_service.submit_inquiry.side_effect = ListingNotApprovedError("Not approved", current_status="sold")
        mock_request = MagicMock()

        dto = InquiryCreate(**sample_valid_inquiry_payload())
        with self.assertRaises(HTTPException) as ctx:
            submit_inquiry(dto, request=mock_request, service=mock_service)

        self.assertEqual(ctx.exception.status_code, 409)
        self.assertIn("sold", ctx.exception.detail)

    def test_route_database_error_returns_500(self):
        """Route translates DatabaseOperationError to HTTP 500."""
        mock_service = MagicMock()
        mock_service.submit_inquiry.side_effect = DatabaseOperationError("DB timeout")
        mock_request = MagicMock()

        dto = InquiryCreate(**sample_valid_inquiry_payload())
        with self.assertRaises(HTTPException) as ctx:
            submit_inquiry(dto, request=mock_request, service=mock_service)

        self.assertEqual(ctx.exception.status_code, 500)
        self.assertIn("Failed to submit inquiry", ctx.exception.detail)


if __name__ == "__main__":
    unittest.main()
