/**
 * Qest Awfar Inquiry Service
 *
 * Connects frontend inquiry submission to backend:
 * POST /api/v1/inquiries
 */

import { apiClient } from "@/lib/api/client";

export interface SubmitInquiryParams {
  listingId: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  message?: string;
}

export interface InquiryResponse {
  id: string;
  listing_id: string;
  status: string;
  message: string;
  created_at: string;
}

export async function submitInquiry(
  params: SubmitInquiryParams
): Promise<InquiryResponse> {
  const payload = {
    listing_id: params.listingId,
    buyer_name: params.buyerName.trim(),
    buyer_phone: params.buyerPhone.trim(),
    buyer_email: params.buyerEmail?.trim() || null,
    message:
      params.message?.trim() ||
      "أرغب في الاستفسار عن تفاصيل التنازل واستكمال الأقساط.",
  };

  return apiClient.post<InquiryResponse>("/inquiries", payload);
}
