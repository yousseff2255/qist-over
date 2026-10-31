import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, locale: string = "ar-EG"): string {
  if (locale === "ar-EG" || locale === "ar") {
    return `${amount.toLocaleString("ar-EG")} ج.م`;
  }
  return `${amount.toLocaleString("en-US")} EGP`;
}

export function formatNumber(value: number, locale: string = "ar-EG"): string {
  if (locale === "ar-EG" || locale === "ar") {
    return value.toLocaleString("ar-EG");
  }
  return value.toLocaleString("en-US");
}

