"""
Qest Awfar — Registration & Manual InstaPay Payment Tests
"""

import unittest
from unittest.mock import MagicMock

from fastapi import HTTPException

from app.api.routes.auth import RegisterRequest, register_user
from app.services.payments import (
    PaymentConflictError,
    PaymentOwnershipError,
    PaymentService,
    PaymentValidationError,
)


class MockBuilder:
    def __init__(self, data=None, count=None):
        self._data = data if data is not None else []
        self._count = count if count is not None else len(self._data)
        self.inserted = None
        self.updated = None

    def select(self, *args, **kwargs): return self
    def eq(self, *args, **kwargs): return self
    def order(self, *args, **kwargs): return self
    def range(self, *args, **kwargs): return self
    def insert(self, payload):
        self.inserted = payload
        return self
    def update(self, payload):
        self.updated = payload
        return self
    def execute(self):
        res = MagicMock()
        res.data = self._data
        res.count = self._count
        return res


class TestRegistrationEndpoint(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()
        self.mock_req = MagicMock()
        self.mock_req.client.host = "127.0.0.99"

    def test_register_new_user_confirmed_without_email_verification(self):
        self.mock_db.auth.admin.create_user.return_value = MagicMock(
            user=MagicMock(id="new-user-uuid")
        )
        users_table = MockBuilder(data=[])
        self.mock_db.table.return_value = users_table

        res = register_user(
            RegisterRequest(
                full_name="عمر حسن",
                email="omar.test@example.com",
                password="Password123",
            ),
            request=self.mock_req,
            db=self.mock_db,
        )
        self.assertEqual(res.id, "new-user-uuid")
        self.assertEqual(res.role, "seller")
        self.mock_db.auth.admin.create_user.assert_called_once()
        call_payload = self.mock_db.auth.admin.create_user.call_args[0][0]
        self.assertTrue(call_payload["email_confirm"])
        self.assertEqual(users_table.inserted, {"id": "new-user-uuid", "role": "seller"})

    def test_register_preserves_existing_admin_role(self):
        self.mock_db.auth.admin.create_user.return_value = MagicMock(
            user=MagicMock(id="admin-uuid")
        )
        users_table = MockBuilder(data=[{"id": "admin-uuid", "role": "admin"}])
        self.mock_db.table.return_value = users_table

        res = register_user(
            RegisterRequest(
                full_name="Admin User",
                email="admin.keep@example.com",
                password="Password123",
            ),
            request=self.mock_req,
            db=self.mock_db,
        )
        self.assertEqual(res.role, "admin")
        self.assertIsNone(users_table.inserted)

    def test_register_duplicate_email_returns_409(self):
        self.mock_db.auth.admin.create_user.side_effect = Exception("User already registered")
        with self.assertRaises(HTTPException) as ctx:
            register_user(
                RegisterRequest(
                    full_name="Dup User",
                    email="dup@example.com",
                    password="Password123",
                ),
                request=self.mock_req,
                db=self.mock_db,
            )
        self.assertEqual(ctx.exception.status_code, 409)


class TestPaymentService(unittest.TestCase):
    def setUp(self):
        self.mock_db = MagicMock()
        self.service = PaymentService(self.mock_db)

    def test_seller_cannot_submit_payment_for_another_users_listing(self):
        listings_tbl = MockBuilder(
            data=[{"id": "l-1", "user_id": "owner-1", "status": "pending_payment", "payment_status": "unpaid"}]
        )
        self.mock_db.table.return_value = listings_tbl

        with self.assertRaises(PaymentOwnershipError):
            self.service.submit_payment(
                listing_id="l-1",
                user_id="attacker-2",
                sender_name="Attacker",
                sender_instapay_identifier="01000000000",
                transaction_reference="TXN-999",
                transfer_date_str="2026-12-04",
                amount=200.0,
            )

    def test_amount_below_listing_fee_rejected(self):
        listings_tbl = MockBuilder(
            data=[{"id": "l-1", "user_id": "owner-1", "status": "pending_payment", "payment_status": "unpaid"}]
        )
        payments_tbl = MockBuilder(data=[])
        self.mock_db.table.side_effect = lambda t: listings_tbl if t == "listings" else payments_tbl

        with self.assertRaises(PaymentValidationError):
            self.service.submit_payment(
                listing_id="l-1",
                user_id="owner-1",
                sender_name="Owner",
                sender_instapay_identifier="01012345678",
                transaction_reference="TXN-123",
                transfer_date_str="2026-12-04",
                amount=100.0,
            )

    def test_duplicate_pending_payment_rejected_with_conflict(self):
        listings_tbl = MockBuilder(
            data=[{"id": "l-1", "user_id": "owner-1", "status": "pending_payment", "payment_status": "pending_verification"}]
        )
        payments_tbl = MockBuilder(data=[{"id": "pay-1", "status": "pending_verification"}])
        self.mock_db.table.side_effect = lambda t: listings_tbl if t == "listings" else payments_tbl

        with self.assertRaises(PaymentConflictError):
            self.service.submit_payment(
                listing_id="l-1",
                user_id="owner-1",
                sender_name="Owner",
                sender_instapay_identifier="01012345678",
                transaction_reference="TXN-124",
                transfer_date_str="2026-12-04",
                amount=200.0,
            )

    def test_confirm_payment_moves_listing_to_pending_review(self):
        payments_tbl = MockBuilder(data=[{"id": "pay-1", "listing_id": "l-1", "status": "pending_verification"}])
        listings_tbl = MockBuilder(data=[{"id": "l-1"}])
        self.mock_db.table.side_effect = lambda t: payments_tbl if t == "listing_payments" else listings_tbl

        res = self.service.confirm_payment(listing_id="l-1", admin_id="admin-1")
        self.assertEqual(res.payment_status, "paid")
        self.assertEqual(res.listing_status, "pending_review")
        self.assertEqual(payments_tbl.updated["status"], "paid")
        self.assertEqual(payments_tbl.updated["verified_by"], "admin-1")
        self.assertEqual(listings_tbl.updated["status"], "pending_review")
        self.assertEqual(listings_tbl.updated["payment_status"], "paid")

    def test_reject_payment_keeps_listing_pending_payment(self):
        payments_tbl = MockBuilder(data=[{"id": "pay-1", "listing_id": "l-1", "status": "pending_verification"}])
        listings_tbl = MockBuilder(data=[{"id": "l-1"}])
        self.mock_db.table.side_effect = lambda t: payments_tbl if t == "listing_payments" else listings_tbl

        res = self.service.reject_payment(
            listing_id="l-1", admin_id="admin-1", rejection_reason="Invalid reference"
        )
        self.assertEqual(res.payment_status, "rejected")
        self.assertEqual(res.listing_status, "pending_payment")
        self.assertEqual(res.rejection_reason, "Invalid reference")
        self.assertEqual(listings_tbl.updated["status"], "pending_payment")
        self.assertEqual(listings_tbl.updated["payment_status"], "rejected")

    def test_seller_can_resubmit_after_rejection(self):
        listings_tbl = MockBuilder(
            data=[{"id": "l-1", "user_id": "owner-1", "status": "pending_payment", "payment_status": "rejected"}]
        )
        payments_tbl = MockBuilder(data=[{"id": "pay-old", "status": "rejected"}])
        # Second call to listing_payments insert returns created row
        payments_tbl._data = [{"id": "pay-old", "status": "rejected", "created_at": "2026-12-04T12:00:00Z"}]
        self.mock_db.table.side_effect = lambda t: listings_tbl if t == "listings" else payments_tbl

        res = self.service.submit_payment(
            listing_id="l-1",
            user_id="owner-1",
            sender_name="Owner",
            sender_instapay_identifier="01012345678",
            transaction_reference="TXN-FIXED",
            transfer_date_str="2026-12-04",
            amount=200.0,
        )
        self.assertEqual(res.payment_status, "pending_verification")
        self.assertEqual(res.listing_status, "pending_payment")


if __name__ == "__main__":
    unittest.main()
