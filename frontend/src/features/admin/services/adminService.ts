/**
 * Qest Awfar Admin Service
 *
 * Provides typed operations for administrators to moderate listings, approve, reject,
 * remove approved listings from the marketplace, and fetch platform stats.
 */

import { apiClient } from "@/lib/api/client";
import { mapBackendListingToFrontend, BackendListingResponse } from "@/lib/api/adapters";
import { CarListing } from "@/types";
import { PaymentDetail } from "@/features/payments/services/paymentService";

export interface AdminListingDetailResponse extends BackendListingResponse {
  seller: {
    id?: string | null;
    user_id?: string | null;
    name: string;
    phone?: string | null;
    email?: string | null;
  };
  financing: BackendListingResponse["financing"] & {
    id?: string | null;
    verification_note?: string | null;
    verified_by?: string | null;
    verified_at?: string | null;
  };
}

export interface AdminListingListResponse {
  items: AdminListingDetailResponse[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface AdminActionResponse {
  listing_id: string;
  status: string;
  message: string;
  updated_at: string;
  verification_note?: string | null;
}

export interface AdminStatsResponse {
  total: number;
  pending_payment: number;
  pending_review: number;
  approved: number;
  rejected: number;
  sold: number;
  total_equity_volume: number;
}

export interface AdminPaymentQueueItem {
  payment: PaymentDetail;
  listing_title_ar?: string | null;
  listing_title_en?: string | null;
  brand: string;
  model: string;
  year: number;
  listing_status: string;
  seller_name: string;
  seller_phone?: string | null;
  seller_email?: string | null;
}

export interface AdminPaymentListResponse {
  items: AdminPaymentQueueItem[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface AdminPaymentActionResponse {
  payment_id: string;
  listing_id: string;
  payment_status: string;
  listing_status: string;
  message: string;
  verified_at: string;
  rejection_reason?: string | null;
}

export async function fetchAdminListings(
  token: string,
  status: "all" | "pending_payment" | "pending_review" | "approved" | "rejected" | "sold" = "all",
  page = 1,
  perPage = 100
): Promise<{
  cars: (CarListing & { sellerPhone?: string | null; sellerEmail?: string | null })[];
  total: number;
  totalPages: number;
}> {
  const res = await apiClient.get<AdminListingListResponse>(
    "/admin/listings",
    { page, per_page: perPage, status },
    token
  );

  const cars = (res.items || []).map((item) => {
    const car = mapBackendListingToFrontend(item);
    return {
      ...car,
      sellerPhone: item.seller?.phone || null,
      sellerEmail: item.seller?.email || null,
      verificationNote: item.financing?.verification_note ?? null,
    };
  });

  return {
    cars,
    total: res.total,
    totalPages: res.total_pages,
  };
}

export async function fetchAdminStats(token: string): Promise<AdminStatsResponse> {
  return apiClient.get<AdminStatsResponse>("/admin/stats", undefined, token);
}

export async function approveListing(
  token: string,
  listingId: string,
  verificationNote?: string
): Promise<AdminActionResponse> {
  return apiClient.post<AdminActionResponse>(
    `/admin/listings/${listingId}/approve`,
    verificationNote ? { verification_note: verificationNote } : {},
    token
  );
}

export async function rejectListing(
  token: string,
  listingId: string,
  rejectionReason: string
): Promise<AdminActionResponse> {
  return apiClient.post<AdminActionResponse>(
    `/admin/listings/${listingId}/reject`,
    { rejection_reason: rejectionReason },
    token
  );
}

export async function removeApprovedListing(
  token: string,
  listingId: string,
  reason: string
): Promise<AdminActionResponse> {
  return apiClient.post<AdminActionResponse>(
    `/admin/listings/${listingId}/remove`,
    { reason },
    token
  );
}

export async function deleteImage(
  token: string,
  imageId: string
): Promise<{ image_id: string; message: string }> {
  return apiClient.delete<{ image_id: string; message: string }>(
    `/admin/images/${imageId}`,
    token
  );
}

export async function fetchAdminPayments(
  token: string,
  status: "all" | "pending_verification" | "paid" | "rejected" = "pending_verification",
  page = 1,
  perPage = 50
): Promise<AdminPaymentListResponse> {
  return apiClient.get<AdminPaymentListResponse>(
    "/admin/payments",
    { status, page, per_page: perPage },
    token
  );
}

export async function confirmListingPayment(
  token: string,
  listingId: string
): Promise<AdminPaymentActionResponse> {
  return apiClient.post<AdminPaymentActionResponse>(
    `/admin/listings/${listingId}/payment/confirm`,
    {},
    token
  );
}

export async function rejectListingPayment(
  token: string,
  listingId: string,
  rejectionReason: string
): Promise<AdminPaymentActionResponse> {
  return apiClient.post<AdminPaymentActionResponse>(
    `/admin/listings/${listingId}/payment/reject`,
    { rejection_reason: rejectionReason },
    token
  );
}
