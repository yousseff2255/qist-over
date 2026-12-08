/**
 * Qest Awfar Authenticated Car Submission Service
 *
 * Implements the end-to-end authenticated seller submission flow:
 * 1. Submit listing data to POST /api/v1/listings with Bearer access token
 * 2. Receive listing ID and upload token
 * 3. Upload real image files via POST /api/v1/listings/{id}/images
 */

import { apiClient } from "@/lib/api/client";
import { SellFormData } from "../types/sellForm.types";

export interface SubmitListingResponse {
  id: string;
  status: string;
  message: string;
  created_at: string;
  upload_token?: string;
}

export interface UploadImageResponse {
  image_id: string;
  storage_path: string;
  listing_id: string;
  is_primary: boolean;
  display_order: number;
}

export async function submitAuthenticatedListing(
  data: SellFormData,
  token: string
): Promise<{ listingId: string; status: string; message: string; imagesUploaded: number }> {
  if (!token) {
    throw new Error("Authentication token is required to submit a listing.");
  }

  const totalRemaining =
    data.totalRemainingAmount ??
    (data.monthlyInstallment || 0) * (data.remainingInstallments || 0);

  const titleAr = `${data.brand} ${data.model} ${data.year}`;
  const titleEn = `${data.brand} ${data.model} ${data.year}`;

  const listingPayload = {
    seller_name: data.sellerName.trim(),
    seller_phone: data.sellerPhone.trim(),
    seller_email: data.sellerEmail?.trim() || null,
    brand: data.brand.trim(),
    model: data.model.trim(),
    year: Number(data.year),
    mileage_km: Number(data.mileageKm),
    transmission: data.transmission.toLowerCase(),
    fuel_type: data.fuelType.toLowerCase(),
    color: data.color.trim(),
    city: data.city.trim(),
    title_ar: titleAr,
    title_en: titleEn,
    financing_company: data.financingCompany.trim(),
    seller_compensation: Number(data.sellerCompensation),
    monthly_installment: Number(data.monthlyInstallment),
    remaining_installments: Number(data.remainingInstallments),
    total_remaining_amount: Number(totalRemaining),
  };

  // Step 1: Create listing associated with authenticated user on backend
  const createdListing = await apiClient.post<SubmitListingResponse>(
    "/listings",
    listingPayload,
    token
  );

  const listingId = createdListing.id;
  const uploadToken = createdListing.upload_token;
  let imagesUploaded = 0;

  // Step 2: Upload real image files from seller's device
  if (listingId && data.photoFiles && data.photoFiles.length > 0) {
    const extraHeaders: Record<string, string> = uploadToken
      ? { "X-Upload-Token": uploadToken }
      : {};

    for (let idx = 0; idx < data.photoFiles.length; idx++) {
      const file = data.photoFiles[idx];
      const formData = new FormData();
      formData.append("file", file, file.name);
      formData.append("is_primary", idx === 0 ? "true" : "false");
      if (uploadToken) {
        formData.append("upload_token", uploadToken);
      }

      try {
        await apiClient.postForm<UploadImageResponse>(
          `/listings/${listingId}/images`,
          formData,
          token,
          extraHeaders
        );
        imagesUploaded++;
      } catch (uploadErr) {
        console.warn(`Failed to upload image ${idx + 1} for listing ${listingId}:`, uploadErr);
      }
    }
  }

  return {
    listingId,
    status: createdListing.status,
    message: createdListing.message,
    imagesUploaded,
  };
}
