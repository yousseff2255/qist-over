export type SortOption =
  | "newest"
  | "installment_asc"
  | "installment_desc"
  | "equity_asc"
  | "equity_desc"
  | "remaining_asc";

export interface CarFilters {
  query?: string;
  brand?: string;
  minYear?: number;
  maxYear?: number;
  minEquity?: number;
  maxEquity?: number;
  minInstallment?: number;
  maxInstallment?: number;
  maxRemainingMonths?: number;
  city?: string;
  transmission?: "automatic" | "manual" | "all";
  verifiedOnly?: boolean;
}
