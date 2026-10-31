"use client";

import React from "react";
import { SortOption } from "../types/filter.types";
import { useLanguage } from "@/context/LanguageContext";
import { ArrowDownUp } from "lucide-react";

interface SortSelectorProps {
  value: SortOption;
  onChange: (sort: SortOption) => void;
}

export function SortSelector({ value, onChange }: SortSelectorProps) {
  const { t } = useLanguage();

  return (
    <div className="flex items-center gap-2">
      <ArrowDownUp className="h-4 w-4 text-brand-dark/50 flex-shrink-0" />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SortOption)}
        className="rounded-xl border border-brand-border bg-white px-3 py-2 text-xs font-semibold text-brand-dark shadow-xs focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/10 cursor-pointer"
      >
        <option value="newest">{t("الأحدث سنة", "Newest Year")}</option>
        <option value="installment_asc">{t("الأقل قسطاً شهرياً", "Lowest Monthly Installment")}</option>
        <option value="installment_desc">{t("الأعلى قسطاً شهرياً", "Highest Monthly Installment")}</option>
        <option value="equity_asc">{t("الأقل أوفر مطلوب", "Lowest Seller Equity")}</option>
        <option value="equity_desc">{t("الأعلى أوفر مطلوب", "Highest Seller Equity")}</option>
        <option value="remaining_asc">{t("الأقل مدة متبقية", "Shortest Remaining Months")}</option>
      </select>
    </div>
  );
}
