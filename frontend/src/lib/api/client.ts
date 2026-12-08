/**
 * Qest Awfar Centralized API Client
 *
 * Provides a standardized HTTP client for interacting with the FastAPI backend.
 * Uses NEXT_PUBLIC_API_URL as the single source of truth; falls back to
 * http://localhost:8000/api/v1 in local development only.
 * Never exposes server secret keys.
 */

const ENV_API_URL = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

export const API_BASE_URL =
  ENV_API_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:8000/api/v1" : "");

const BASE_URL = API_BASE_URL;

export interface ApiError {
  status: number;
  message: string;
  detail?: any;
}

export class ApiException extends Error {
  status: number;
  detail: any;

  constructor(status: number, message: string, detail?: any) {
    super(message);
    this.name = "ApiException";
    this.status = status;
    this.detail = detail;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorMessage = `HTTP Error ${res.status}`;
    let detail: any = null;

    try {
      const data = await res.json();
      detail = data.detail;
      if (typeof detail === "string") {
        errorMessage = detail;
      } else if (Array.isArray(detail)) {
        // FastAPI validation errors (422)
        errorMessage = detail
          .map((err) => `${err.loc?.slice(1)?.join(".") || "field"}: ${err.msg}`)
          .join(" | ");
      } else if (data.message) {
        errorMessage = data.message;
      }
    } catch {
      // Body is not JSON
      errorMessage = res.statusText || errorMessage;
    }

    throw new ApiException(res.status, errorMessage, detail);
  }

  // Handle 204 No Content
  if (res.status === 204) {
    return {} as T;
  }

  return res.json();
}

async function safeFetch(url: string, init?: RequestInit): Promise<Response> {
  if (!BASE_URL) {
    throw new ApiException(
      0,
      "عنوان خادم الـ API غير مضبوط (NEXT_PUBLIC_API_URL). يرجى ضبط متغير البيئة في إعدادات النشر."
    );
  }
  try {
    return await fetch(url, init);
  } catch (err: any) {
    if (err.name === "TypeError" || (err.message && err.message.toLowerCase().includes("fetch"))) {
      throw new ApiException(
        0,
        `تعذر الاتصال بخادم قسط أوفر (${BASE_URL}). يرجى التأكد من توفر الخادم.`,
        err
      );
    }
    throw err;
  }
}

export const apiClient = {
  getBaseUrl(): string {
    return BASE_URL;
  },

  async get<T>(
    endpoint: string,
    params?: Record<string, string | number | boolean | undefined | null>,
    token?: string | null
  ): Promise<T> {
    const url = new URL(
      `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`
    );

    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          url.searchParams.append(key, String(val));
        }
      });
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await safeFetch(url.toString(), {
      method: "GET",
      headers,
      cache: "no-store",
    });

    return handleResponse<T>(res);
  },

  async post<T>(
    endpoint: string,
    body: any,
    token?: string | null,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...extraHeaders,
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await safeFetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    return handleResponse<T>(res);
  },

  async postForm<T>(
    endpoint: string,
    formData: FormData,
    token?: string | null,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...extraHeaders,
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    // Notice: Do NOT set Content-Type header when sending FormData,
    // fetch will automatically set it along with the multipart boundary!
    const res = await safeFetch(url, {
      method: "POST",
      headers,
      body: formData,
    });

    return handleResponse<T>(res);
  },

  async delete<T>(
    endpoint: string,
    token?: string | null
  ): Promise<T> {
    const url = `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

    const headers: Record<string, string> = {
      Accept: "application/json",
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await safeFetch(url, {
      method: "DELETE",
      headers,
    });

    return handleResponse<T>(res);
  },
};
