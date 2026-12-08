/**
 * Qest Awfar Car Listing Service
 *
 * Connects frontend to the FastAPI backend public listing endpoints:
 * - GET /api/v1/listings (browse & filter approved cars)
 * - GET /api/v1/listings/{id} (car detail view)
 * Uses the adapter layer to translate snake_case response into frontend types.
 */

import { CarListing, SupportedLanguage } from "@/types";
import { CarFilters, SortOption } from "@/features/listings/types/filter.types";
import { apiClient } from "@/lib/api/client";
import {
  BackendListingResponse,
  mapBackendListingToFrontend,
  mapFrontendFiltersToBackendParams,
} from "@/lib/api/adapters";

interface BackendListResponse {
  items: BackendListingResponse[];
  total: number;
  total_pages?: number;
  page?: number;
  per_page?: number;
}

/**
 * Fetches approved listings from the backend with proper error handling.
 * Does NOT fall back to mock data - returns empty array on failure so UIs can show loading/error states.
 */
export async function fetchCarsFromBackend(
  page = 1,
  perPage = 24,
): Promise<{ items: CarListing[]; pagination: { total: number; total_pages: number } }> {
  try {
    const res = await apiClient.get<BackendListResponse>("/listings", {
      page,
      per_page: perPage,
    });
    const mapped = (res.items || []).map(mapBackendListingToFrontend);
    return {
      items: mapped,
      pagination: {
        total: res.total || mapped.length,
        total_pages: res.total_pages || Math.ceil((res.total || 0) / perPage),
      },
    };
  } catch (err) {
    console.warn("Failed to fetch cars from backend API:", err);
    return { items: [], pagination: { total: 0, total_pages: 0 } };
  }
}

/**
 * Public: Browse approved listings with filters, sorting, and pagination.
 * Connects frontend filters to backend parameters using the adapter layer.
 * Returns real backend data - no mock fallback.
 */
export async function getCars(
  page = 1,
  perPage = 24,
  filters: CarFilters = {},
  sort: SortOption = "newest",
): Promise<CarListing[]> {
  const params = mapFrontendFiltersToBackendParams(filters);
  params.page = page;
  params.per_page = perPage;

  try {
    const res = await apiClient.get<BackendListResponse>("/listings", params);
    const mapped = (res.items || []).map(mapBackendListingToFrontend);

    // Apply client-side filtering for query (backend may not support all languages)
    let results = mapped;

    if (filters.query && filters.query.trim() !== "") {
      const q = filters.query.trim().toLowerCase();
      results = results.filter(
        (car) =>
          car.title.ar.toLowerCase().includes(q) ||
          car.title.en.toLowerCase().includes(q) ||
          car.brand.toLowerCase().includes(q) ||
          car.model.toLowerCase().includes(q) ||
          car.city.ar.toLowerCase().includes(q) ||
          car.city.en.toLowerCase().includes(q)
      );
    }

    // Apply client-side sorting (backend may not support all sort options)
    if (sort === "equity_asc") {
      results.sort((a, b) => a.financing.sellerCompensation - b.financing.sellerCompensation);
    } else if (sort === "equity_desc") {
      results.sort((a, b) => b.financing.sellerCompensation - a.financing.sellerCompensation);
    } else if (sort === "installment_asc") {
      results.sort((a, b) => a.financing.monthlyInstallment - b.financing.monthlyInstallment);
    } else if (sort === "installment_desc") {
      results.sort((a, b) => b.financing.monthlyInstallment - a.financing.monthlyInstallment);
    } else if (sort === "remaining_asc") {
      results.sort((a, b) => a.financing.remainingInstallments - b.financing.remainingInstallments);
    } else if (sort === "newest") {
      results.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    return results;
  } catch (err) {
    console.warn("Backend listing fetch failed:", err);
    return [];
  }
}

/**
 * Public: Fetches featured cars - only real backend data, no mock fallback.
 */
export async function getFeaturedCars(
  page = 1,
  perPage = 6,
): Promise<CarListing[]> {
  try {
    const res = await apiClient.get<BackendListResponse>("/listings", {
      page,
      per_page: perPage,
    });
    const mapped = (res.items || []).map(mapBackendListingToFrontend);
    return mapped.length > 0 ? mapped : [];
  } catch (err) {
    console.warn("Failed to fetch featured cars from backend API:", err);
    return [];
  }
}

/**
 * Public: Fetches a single car detail by ID from the backend.
 * Returns null if not found - caller handles empty state.
 */
export async function getCarById(id: string): Promise<CarListing | null> {
  try {
    const res = await apiClient.get<BackendListingResponse>(
      `/listings/${id}`
    );
    if (!res || !res.id) return null;
    return mapBackendListingToFrontend(res);
  } catch (err: any) {
    if (err.status === 404) return null;
    console.warn(`Failed to fetch car ${id} from backend:`, err);
    return null;
  }
}

export async function searchCars(
  filters: CarFilters = {},
  sort: SortOption = "newest",
  page = 1,
  perPage = 24
): Promise<CarListing[]> {
  const params = mapFrontendFiltersToBackendParams(filters);
  params.page = page;
  params.per_page = perPage;

  try {
    const res = await apiClient.get<BackendListResponse>("/listings", params);
    let results = (res.items || []).map(mapBackendListingToFrontend);

    if (filters.query?.trim()) {
      const q = filters.query.trim().toLowerCase();
      results = results.filter(
        (car) =>
          car.title.ar.toLowerCase().includes(q) ||
          car.title.en.toLowerCase().includes(q) ||
          car.brand.toLowerCase().includes(q) ||
          car.model.toLowerCase().includes(q) ||
          car.city.ar.toLowerCase().includes(q) ||
          car.city.en.toLowerCase().includes(q)
      );
    }

    if (filters.city && filters.city !== "all") {
      const city = filters.city.trim().toLowerCase();
      results = results.filter(
        (car) =>
          car.city.ar.toLowerCase().includes(city) ||
          car.city.en.toLowerCase().includes(city)
      );
    }

    if (filters.transmission && filters.transmission !== "all") {
      results = results.filter(
        (car) => car.transmission === filters.transmission
      );
    }

    if (filters.minYear !== undefined) {
      results = results.filter((car) => car.year >= filters.minYear!);
    }

    if (filters.maxYear !== undefined) {
      results = results.filter((car) => car.year <= filters.maxYear!);
    }

    if (filters.minEquity !== undefined) {
      results = results.filter(
        (car) => car.financing.sellerCompensation >= filters.minEquity!
      );
    }

    if (filters.maxEquity !== undefined) {
      results = results.filter(
        (car) => car.financing.sellerCompensation <= filters.maxEquity!
      );
    }

    if (sort === "equity_asc") {
      results.sort(
        (a, b) => a.financing.sellerCompensation - b.financing.sellerCompensation
      );
    } else if (sort === "equity_desc") {
      results.sort(
        (a, b) => b.financing.sellerCompensation - a.financing.sellerCompensation
      );
    } else if (sort === "installment_asc") {
      results.sort(
        (a, b) => a.financing.monthlyInstallment - b.financing.monthlyInstallment
      );
    } else if (sort === "installment_desc") {
      results.sort(
        (a, b) => b.financing.monthlyInstallment - a.financing.monthlyInstallment
      );
    } else if (sort === "remaining_asc") {
      results.sort(
        (a, b) => a.financing.remainingInstallments - b.financing.remainingInstallments
      );
    } else if (sort === "newest") {
      results.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    return results;
  } catch (err) {
    console.warn("Backend search failed:", err);
    return [];
  }
}

export interface WhatsAppContactResult {
  available: boolean;
  whatsapp_url: string | null;
  message?: string | null;
}

export async function getListingWhatsAppContact(
  listingId: string,
  lang: SupportedLanguage = "ar"
): Promise<WhatsAppContactResult> {
  try {
    return await apiClient.get<WhatsAppContactResult>(
      `/listings/${listingId}/whatsapp`,
      { lang }
    );
  } catch (err: any) {
    return {
      available: false,
      whatsapp_url: null,
      message:
        err?.message ||
        (lang === "ar"
          ? "تعذر تجهيز رابط واتساب للبائع."
          : "Could not load seller WhatsApp contact."),
    };
  }
}

export async function fetchMyListings(
  token: string,
  page = 1,
  perPage = 50
): Promise<{ items: CarListing[]; total: number }> {
  const res = await apiClient.get<BackendListResponse>(
    "/my-listings",
    { page, per_page: perPage },
    token
  );
  return {
    items: (res.items || []).map(mapBackendListingToFrontend),
    total: res.total || 0,
  };
}

export async function fetchMyListingById(
  token: string,
  listingId: string
): Promise<CarListing | null> {
  try {
    const res = await apiClient.get<BackendListingResponse>(
      `/my-listings/${listingId}`,
      undefined,
      token
    );
    if (!res || !res.id) return null;
    return mapBackendListingToFrontend(res);
  } catch (err: any) {
    if (err?.status === 404) return null;
    throw err;
  }
}
