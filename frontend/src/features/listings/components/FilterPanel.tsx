"use client";

import React from "react";
import { CarFilters } from "../types/filter.types";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency } from "@/lib/utils";
import { Filter, RotateCcw, ShieldCheck, Check } from "lucide-react";

interface FilterPanelProps {
  filters: CarFilters;
  onChange: (updated: CarFilters) => void;
  onReset: () => void;
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
}

const BRANDS = [
  "Toyota",
  "Hyundai",
  "Kia",
  "MG",
  "Nissan",
  "Mercedes-Benz",
  "Chery",
  "Peugeot",
];

const CITIES = [
  { ar: "القاهرة", en: "Cairo" },
  { ar: "الجيزة", en: "Giza" },
  { ar: "الإسكندرية", en: "Alexandria" },
  { ar: "طنطا", en: "Tanta" },
  { ar: "المنصورة", en: "Mansoura" },
];

export function FilterPanel({
  filters,
  onChange,
  onReset,
  isMobileDrawer = false,
  onCloseMobile,
}: FilterPanelProps) {
  const { lang, t } = useLanguage();

  const update = (partial: Partial<CarFilters>) => {
    onChange({ ...filters, ...partial });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-brand-border">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-brand-blue" />
          <h3 className="font-bold text-sm text-brand-dark uppercase tracking-wider">
            {t("فلاتر التمويل والسيارة", "Filter Vehicles")}
          </h3>
        </div>

        <button
          onClick={onReset}
          className="text-xs text-brand-dark/50 hover:text-brand-orange transition-colors flex items-center gap-1 font-medium"
        >
          <RotateCcw className="h-3 w-3" />
          <span>{t("إعادة ضبط", "Reset")}</span>
        </button>
      </div>

      {/* Verified Loans Only Toggle */}
      <div className="rounded-2xl border border-green-200 bg-green-50/60 p-3.5">
        <label className="flex items-center justify-between cursor-pointer select-none">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-status-success" />
            <span className="text-xs font-bold text-brand-dark">
              {t("عقود تمويل موثقة فقط", "Verified Loans Only")}
            </span>
          </div>
          <input
            type="checkbox"
            checked={!!filters.verifiedOnly}
            onChange={(e) => update({ verifiedOnly: e.target.checked })}
            className="h-4 w-4 rounded-md border-gray-300 text-status-success focus:ring-status-success"
          />
        </label>
      </div>

      {/* Brand Selection */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-brand-dark">
          {t("الماركة", "Brand / Make")}
        </label>
        <select
          value={filters.brand || "all"}
          onChange={(e) => update({ brand: e.target.value })}
          className="w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 text-xs font-medium text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
        >
          <option value="all">{t("جميع الماركات", "All Brands")}</option>
          {BRANDS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {/* City / Governorate */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-brand-dark">
          {t("المدينة / المحافظة", "City / Governorate")}
        </label>
        <select
          value={filters.city || "all"}
          onChange={(e) => update({ city: e.target.value })}
          className="w-full rounded-xl border border-brand-border bg-white px-3 py-2.5 text-xs font-medium text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
        >
          <option value="all">{t("جميع المحافظات", "All Cities")}</option>
          {CITIES.map((c) => (
            <option key={c.en} value={c[lang]}>
              {c[lang]}
            </option>
          ))}
        </select>
      </div>

      {/* Maximum Monthly Installment Range */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label className="font-bold text-brand-dark">
            {t("أقصى قسط شهري", "Max Monthly Installment")}
          </label>
          <span className="font-bold text-brand-blue">
            {filters.maxInstallment
              ? formatCurrency(filters.maxInstallment, lang)
              : t("أي قسط", "Any")}
          </span>
        </div>
        <input
          type="range"
          min="5000"
          max="50000"
          step="2500"
          value={filters.maxInstallment || 50000}
          onChange={(e) => {
            const val = Number(e.target.value);
            update({ maxInstallment: val === 50000 ? undefined : val });
          }}
          className="w-full accent-brand-blue cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-brand-dark/40 font-medium">
          <span>{formatCurrency(5000, lang)}</span>
          <span>{formatCurrency(50000, lang)}</span>
        </div>
      </div>

      {/* Maximum Seller Equity Range (الأوفر) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label className="font-bold text-brand-dark">
            {t("أقصى أوفر مطلوب (للبائع)", "Max Seller Equity")}
          </label>
          <span className="font-bold text-brand-orange">
            {filters.maxEquity
              ? formatCurrency(filters.maxEquity, lang)
              : t("أي مبلغ", "Any")}
          </span>
        </div>
        <input
          type="range"
          min="100000"
          max="1200000"
          step="50000"
          value={filters.maxEquity || 1200000}
          onChange={(e) => {
            const val = Number(e.target.value);
            update({ maxEquity: val === 1200000 ? undefined : val });
          }}
          className="w-full accent-brand-orange cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-brand-dark/40 font-medium">
          <span>{formatCurrency(100000, lang)}</span>
          <span>{formatCurrency(1200000, lang)}</span>
        </div>
      </div>

      {/* Maximum Remaining Months */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-brand-dark">
          {t("أقصى مدة أقساط متبقية", "Max Remaining Installments")}
        </label>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { label: t("الكل", "All"), val: undefined },
            { label: "24", val: 24 },
            { label: "36", val: 36 },
            { label: "48", val: 48 },
          ].map((item, idx) => {
            const active = filters.maxRemainingMonths === item.val;
            return (
              <button
                key={idx}
                onClick={() => update({ maxRemainingMonths: item.val })}
                className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-brand-dark text-white shadow-xs"
                    : "bg-brand-light text-brand-dark/70 hover:bg-brand-border"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Transmission */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-brand-dark">
          {t("ناقل الحركة", "Transmission")}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: t("الكل", "All"), val: "all" },
            { label: t("أوتوماتيك", "Auto"), val: "automatic" },
            { label: t("مانيوال", "Manual"), val: "manual" },
          ].map((item) => {
            const active = (filters.transmission || "all") === item.val;
            return (
              <button
                key={item.val}
                onClick={() =>
                  update({
                    transmission: item.val as "all" | "automatic" | "manual",
                  })
                }
                className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-brand-blue text-white shadow-xs"
                    : "bg-brand-light text-brand-dark/70 hover:bg-brand-border"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Close button for mobile drawer */}
      {isMobileDrawer && (
        <button
          onClick={onCloseMobile}
          className="mt-4 w-full rounded-xl bg-brand-dark py-3 text-xs font-bold text-white shadow-sm"
        >
          {t("تطبيق الفلاتر وعرض النتائج", "Apply Filters & View Results")}
        </button>
      )}
    </div>
  );
}
