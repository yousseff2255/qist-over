"use client";

import React from "react";
import { CarFilters } from "../types/filter.types";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { X, RotateCcw } from "lucide-react";

interface ActiveFiltersProps {
  filters: CarFilters;
  onRemove: (key: keyof CarFilters) => void;
  onReset: () => void;
}

export function ActiveFilters({ filters, onRemove, onReset }: ActiveFiltersProps) {
  const { lang, t } = useLanguage();

  const activePills: { key: keyof CarFilters; label: string }[] = [];

  if (filters.brand && filters.brand !== "all") {
    activePills.push({
      key: "brand",
      label: `${t("الماركة:", "Brand:")} ${filters.brand}`,
    });
  }

  if (filters.city && filters.city !== "all") {
    activePills.push({
      key: "city",
      label: `${t("المدينة:", "City:")} ${filters.city}`,
    });
  }

  if (filters.transmission && filters.transmission !== "all") {
    activePills.push({
      key: "transmission",
      label:
        filters.transmission === "automatic"
          ? t("أوتوماتيك", "Automatic")
          : t("مانيوال", "Manual"),
    });
  }

  if (filters.verifiedOnly) {
    activePills.push({
      key: "verifiedOnly",
      label: t("تمويل موثق فقط", "Verified Only"),
    });
  }

  if (filters.maxEquity) {
    activePills.push({
      key: "maxEquity",
      label: `${t("أقصى أوفر:", "Max Equity:")} ${formatCurrency(filters.maxEquity, lang)}`,
    });
  }

  if (filters.maxInstallment) {
    activePills.push({
      key: "maxInstallment",
      label: `${t("أقصى قسط:", "Max Monthly:")} ${formatCurrency(filters.maxInstallment, lang)}`,
    });
  }

  if (filters.maxRemainingMonths) {
    activePills.push({
      key: "maxRemainingMonths",
      label: `${t("أقصى مدة:", "Max Duration:")} ${formatNumber(filters.maxRemainingMonths, lang)} ${t("شهر", "mo")}`,
    });
  }

  if (activePills.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      <span className="text-xs font-semibold text-brand-dark/50 me-1">
        {t("الفلاتر المطبقة:", "Active:")}
      </span>

      {activePills.map((pill) => (
        <span
          key={pill.key}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-light border border-brand-border px-3 py-1 text-xs font-medium text-brand-dark shadow-2xs"
        >
          <span>{pill.label}</span>
          <button
            onClick={() => onRemove(pill.key)}
            className="hover:text-status-error text-brand-dark/60 transition-colors"
            aria-label={`Remove ${pill.label}`}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      <button
        onClick={onReset}
        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-orange hover:underline ms-2"
      >
        <RotateCcw className="h-3 w-3" />
        <span>{t("إعادة ضبط", "Reset all")}</span>
      </button>
    </div>
  );
}
