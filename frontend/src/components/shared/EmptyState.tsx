"use client";

import React from "react";
import { SearchX, RotateCcw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface EmptyStateProps {
  title?: string;
  description?: string;
  onReset?: () => void;
}

export function EmptyState({ title, description, onReset }: EmptyStateProps) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-brand-border bg-white px-6 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-light text-brand-dark/40">
        <SearchX className="h-8 w-8" />
      </div>

      <h3 className="mt-5 text-lg font-bold text-brand-dark">
        {title || t("لم نجد سيارات مطابقة لمعايير البحث", "No vehicles found matching your criteria")}
      </h3>

      <p className="mt-2 max-w-sm text-xs text-brand-dark/60 leading-relaxed">
        {description ||
          t(
            "جرب تخفيف شروط البحث، زيادة نطاق الأوفر أو القسط الشهري، أو البحث بدون تحديد الماركة.",
            "Try broadening your filter criteria, expanding your equity or installment ranges, or searching without brand restrictions."
          )}
      </p>

      {onReset && (
        <button
          onClick={onReset}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-dark px-5 py-2.5 text-xs font-semibold text-white transition-all hover:bg-brand-blue"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t("إعادة ضبط كل الفلاتر", "Reset All Filters")}</span>
        </button>
      )}
    </div>
  );
}
