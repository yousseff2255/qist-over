import { apiClient } from "@/lib/api/client";

export interface PaymentConfig {
  listing_fee_egp: number;
  currency: string;
  payment_method: string;
  recipient_name: string;
  recipient_handle: string;
  recipient_phone: string;
  instructions_ar: string;
  instructions_en: string;
  configured: boolean;
}

export interface PaymentSubmitPayload {
  senderName: string;
  senderInstapayIdentifier: string;
  transactionReference: string;
  transferDate: string;
  amount: number;
  receiptFile?: File | null;
}

export interface PaymentSubmitResponse {
  payment_id: string;
  listing_id: string;
  payment_status: string;
  listing_status: string;
  message: string;
  created_at: string;
}

export interface PaymentDetail {
  id: string;
  listing_id: string;
  user_id: string;
  amount: number;
  expected_fee: number;
  currency: string;
  payment_method: string;
  sender_name: string;
  sender_instapay_identifier: string;
  transaction_reference: string;
  transfer_date: string;
  receipt_url?: string | null;
  status: string;
  rejection_reason?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at: string;
}

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  return apiClient.get<PaymentConfig>("/payments/config");
}

export async function submitListingPayment(
  listingId: string,
  payload: PaymentSubmitPayload,
  token: string
): Promise<PaymentSubmitResponse> {
  const formData = new FormData();
  formData.append("sender_name", payload.senderName.trim());
  formData.append(
    "sender_instapay_identifier",
    payload.senderInstapayIdentifier.trim()
  );
  formData.append("transaction_reference", payload.transactionReference.trim());
  formData.append("transfer_date", payload.transferDate.trim());
  formData.append("amount", String(Number(payload.amount)));
  if (payload.receiptFile) {
    formData.append("receipt", payload.receiptFile, payload.receiptFile.name);
  }

  return apiClient.postForm<PaymentSubmitResponse>(
    `/listings/${listingId}/payment`,
    formData,
    token
  );
}

export async function fetchOwnListingPayment(
  listingId: string,
  token: string
): Promise<PaymentDetail | null> {
  return apiClient.get<PaymentDetail | null>(
    `/listings/${listingId}/payment`,
    undefined,
    token
  );
}
