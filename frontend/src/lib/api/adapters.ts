/**
 * Qest Awfar Frontend–Backend Adapter Layer
 *
 * Bridges the gap between the FastAPI backend response schemas (snake_case,
 * single string city, explicit public projection) and frontend types (camelCase,
 * bilingual objects).
 */

import { CarListing, CarFinancing, ListingStatus, PaymentStatus } from "@/types";
import { CarFilters } from "@/features/listings/types/filter.types";

export const EGYPTIAN_CITIES: Record<string, { ar: string; en: string }> = {
  cairo: { ar: "القاهرة", en: "Cairo" },
  giza: { ar: "الجيزة", en: "Giza" },
  alexandria: { ar: "الإسكندرية", en: "Alexandria" },
  tanta: { ar: "طنطا", en: "Tanta" },
  mansoura: { ar: "المنصورة", en: "Mansoura" },
  suez: { ar: "السويس", en: "Suez" },
  "port said": { ar: "بورسعيد", en: "Port Said" },
  asyut: { ar: "أسيوط", en: "Asyut" },
  ismailia: { ar: "الإسماعيلية", en: "Ismailia" },
  fayoum: { ar: "الفيوم", en: "Fayoum" },
  zagazig: { ar: "الزقازيق", en: "Zagazig" },
  damietta: { ar: "دمياط", en: "Damietta" },
  aswan: { ar: "أسوان", en: "Aswan" },
  luxor: { ar: "الأقصر", en: "Luxor" },
  hurghada: { ar: "الغردقة", en: "Hurghada" },
  "sharm el sheikh": { ar: "شرم الشيخ", en: "Sharm El Sheikh" },

  // Arabic variants
  "القاهرة": { ar: "القاهرة", en: "Cairo" },
  "الجيزة": { ar: "الجيزة", en: "Giza" },
  "الإسكندرية": { ar: "الإسكندرية", en: "Alexandria" },
  "اسكندرية": { ar: "الإسكندرية", en: "Alexandria" },
  "طنطا": { ar: "طنطا", en: "Tanta" },
  "المنصورة": { ar: "المنصورة", en: "Mansoura" },
  "السويس": { ar: "السويس", en: "Suez" },
  "بورسعيد": { ar: "بورسعيد", en: "Port Said" },
  "أسيوط": { ar: "أسيوط", en: "Asyut" },
  "الإسماعيلية": { ar: "الإسماعيلية", en: "Ismailia" },
  "الفيوم": { ar: "الفيوم", en: "Fayoum" },
  "الزقازيق": { ar: "الزقازيق", en: "Zagazig" },
  "دمياط": { ar: "دمياط", en: "Damietta" },
  "أسوان": { ar: "أسوان", en: "Aswan" },
  "الأقصر": { ar: "الأقصر", en: "Luxor" },
  "الغردقة": { ar: "الغردقة", en: "Hurghada" },
  "شرم الشيخ": { ar: "شرم الشيخ", en: "Sharm El Sheikh" },
};

export function resolveBilingualCity(cityStr?: string | null): { ar: string; en: string } {
  if (!cityStr || !cityStr.trim()) {
    return { ar: "القاهرة", en: "Cairo" };
  }
  const normalized = cityStr.trim().toLowerCase();
  const found = EGYPTIAN_CITIES[normalized] || EGYPTIAN_CITIES[cityStr.trim()];
  if (found) return found;

  // Fallback: use string for both
  return { ar: cityStr.trim(), en: cityStr.trim() };
}

export function mapBackendStatusToFrontend(backendStatus?: string): ListingStatus {
  switch (backendStatus?.toLowerCase()) {
    case "draft":
      return "draft";
    case "pending_payment":
      return "pending_payment";
    case "approved":
      return "approved";
    case "pending_review":
      return "pending_review";
    case "rejected":
      return "rejected";
    case "sold":
      return "sold";
    default:
      return "pending_review";
  }
}

export interface BackendListingResponse {
  id: string;
  title_ar?: string | null;
  title_en?: string | null;
  brand: string;
  model: string;
  year: number;
  mileage_km: number;
  city: string;
  transmission: string;
  fuel_type: string;
  color: string;
  status: string;
  payment_status?: string | null;
  payment_rejection_reason?: string | null;
  payment_transaction_reference?: string | null;
  payment_amount?: number | null;
  images?: string[];
  financing: {
    seller_compensation: number;
    monthly_installment: number;
    remaining_installments: number;
    total_remaining_amount: number;
    financing_company: string;
    is_verified: boolean;
    verification_note?: string | null;
  };
  seller: {
    id?: string | null;
    name: string;
  };
  created_at: string;
  updated_at?: string | null;
  status_updated_at?: string | null;
  verification_note?: string | null;
}

export function mapBackendListingToFrontend(raw: BackendListingResponse): CarListing {
  const city = resolveBilingualCity(raw.city);
  const titleAr = raw.title_ar || `${raw.brand} ${raw.model} ${raw.year}`;
  const titleEn = raw.title_en || `${raw.brand} ${raw.model} ${raw.year}`;

  const financing: CarFinancing = {
    sellerCompensation: Number(raw.financing?.seller_compensation ?? 0),
    monthlyInstallment: Number(raw.financing?.monthly_installment ?? 0),
    remainingInstallments: Number(raw.financing?.remaining_installments ?? 0),
    totalRemainingAmount: Number(raw.financing?.total_remaining_amount ?? 0),
    financingCompany: raw.financing?.financing_company || "جهة تمويل معتمدة",
    isVerified: Boolean(raw.financing?.is_verified),
  };

  const transmission =
    raw.transmission?.toLowerCase() === "manual" ? "manual" : "automatic";

  let fuelType: "petrol" | "diesel" | "hybrid" | "electric" = "petrol";
  const ft = raw.fuel_type?.toLowerCase();
  if (ft === "diesel" || ft === "hybrid" || ft === "electric") {
    fuelType = ft;
  }

  // Only genuine images returned by the backend — never inject demo/fallback stock cars
  const images = Array.isArray(raw.images)
    ? raw.images.filter((url): url is string => typeof url === "string" && url.trim().length > 0)
    : [];

  return {
    id: String(raw.id),
    title: {
      ar: titleAr,
      en: titleEn,
    },
    brand: raw.brand || "",
    model: raw.model || "",
    year: Number(raw.year || 2023),
    mileageKm: Number(raw.mileage_km || 0),
    city,
    transmission,
    fuelType,
    color: raw.color || "فضي",
    images,
    financing,
    status: mapBackendStatusToFrontend(raw.status),
    paymentStatus: (raw.payment_status as PaymentStatus) || undefined,
    paymentRejectionReason: raw.payment_rejection_reason ?? null,
    paymentTransactionReference: raw.payment_transaction_reference ?? null,
    paymentAmount: raw.payment_amount ?? null,
    isFeatured: Boolean(raw.financing?.is_verified),
    seller: {
      id: raw.seller?.id || "guest",
      name: raw.seller?.name || "بائع قسط أوفر",
    },
    createdAt: raw.created_at || new Date().toISOString(),
    statusUpdatedAt: raw.status_updated_at || undefined,
    verificationNote: raw.verification_note ?? raw.financing?.verification_note ?? null,
  };
}

export function mapFrontendFiltersToBackendParams(
  filters: CarFilters = {}
): Record<string, string | number | undefined> {
  const params: Record<string, string | number | undefined> = {};

  if (filters.brand && filters.brand !== "all") {
    params.brand = filters.brand.trim();
  }

  if (filters.city && filters.city !== "all") {
    params.city = filters.city.trim();
  }

  if (filters.transmission && filters.transmission !== "all") {
    params.transmission = filters.transmission.toLowerCase();
  }

  if (filters.minYear) {
    params.min_year = filters.minYear;
  }

  if (filters.maxYear) {
    params.max_year = filters.maxYear;
  }

  if (filters.minEquity !== undefined) {
    params.min_compensation = filters.minEquity;
  }

  if (filters.maxEquity !== undefined) {
    params.max_compensation = filters.maxEquity;
  }

  if (filters.minInstallment !== undefined) {
    params.min_monthly = filters.minInstallment;
  }

  if (filters.maxInstallment !== undefined) {
    params.max_monthly = filters.maxInstallment;
  }

  return params;
}
