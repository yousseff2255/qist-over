-- Qest Awfar Migration 002: Manual InstaPay Listing Payments
-- Run this script in the Supabase Dashboard -> SQL Editor.

-- 1. Add separate payment_status column on listings (does NOT modify existing listing statuses)
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30) NOT NULL DEFAULT 'unpaid';

-- 2. Create listing_payments table linked to listings and users
CREATE TABLE IF NOT EXISTS public.listing_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  expected_fee NUMERIC(12, 2) NOT NULL DEFAULT 200 CHECK (expected_fee > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'EGP',
  payment_method VARCHAR(30) NOT NULL DEFAULT 'instapay',
  sender_name VARCHAR(150) NOT NULL,
  sender_instapay_identifier VARCHAR(120) NOT NULL,
  transaction_reference VARCHAR(120) NOT NULL,
  transfer_date DATE NOT NULL,
  receipt_storage_path TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('unpaid', 'pending_verification', 'paid', 'rejected')),
  rejection_reason TEXT,
  verified_by UUID REFERENCES public.users(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_listing_payments_listing_id
  ON public.listing_payments(listing_id);

CREATE INDEX IF NOT EXISTS idx_listing_payments_user_id
  ON public.listing_payments(user_id);

CREATE INDEX IF NOT EXISTS idx_listing_payments_status
  ON public.listing_payments(status);

-- 3. Enable RLS so owners can read only their own payments; all writes go through backend service role
ALTER TABLE public.listing_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own listing payments" ON public.listing_payments;
CREATE POLICY "Users can view own listing payments"
  ON public.listing_payments
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
