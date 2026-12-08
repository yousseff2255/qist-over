"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { SellFormData } from "../types/sellForm.types";
import {
  CheckCircle2,
  ShieldCheck,
  Building2,
  Calendar,
  Gauge,
  MapPin,
  AlertCircle,
} from "lucide-react";

interface ReviewStepProps {
  data: Partial<SellFormData>;
  onChange: (partial: Partial<SellFormData>) => void;
}

export function ReviewStep({ data, onChange }: ReviewStepProps) {
  const { lang, t } = useLanguage();

  const monthly = data.monthlyInstallment || 0;
  const remaining = data.remainingInstallments || 0;
  const equity = data.sellerCompensation || 0;
  const totalDebt = monthly * remaining;

  return (
    <div className="space-y-6">
      <div className="border-b border-brand-border pb-4">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("مراجعة الإعلان والاعتماد النهائي", "Review Listing & Submit")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "راجع كافة تفاصيل سيارتك والبيانات التمويلية بدقة قبل إرسالها للنشر على المنصة.",
            "Verify all car specifications and financial metrics before final submission."
          )}
        </p>
      </div>

      {/* Summary Card */}
      <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-xs space-y-6">
        {/* Car Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-brand-border gap-2">
          <div>
            <span className="text-xs font-bold text-brand-blue uppercase tracking-wider">
              {data.brand} • {data.year}
            </span>
            <h4 className="text-xl font-extrabold text-brand-dark mt-0.5">
              {data.brand} {data.model} {data.year}
            </h4>
          </div>
          <span className="text-xs font-semibold text-brand-dark/70 flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-brand-orange" />
            {data.city}
          </span>
        </div>

        {/* Financial Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-brand-orange/30 bg-orange-50/50 p-4">
            <span className="text-[11px] font-bold text-brand-dark/60 block">
              {t("الأوفر المطلوب للبائع:", "Seller Equity:")}
            </span>
            <span className="text-xl font-extrabold text-brand-orange mt-1 block">
              {formatCurrency(equity, lang)}
            </span>
          </div>

          <div className="rounded-2xl border border-brand-border bg-brand-light/60 p-4">
            <span className="text-[11px] font-bold text-brand-dark/60 block">
              {t("القسط الشهري:", "Monthly Installment:")}
            </span>
            <span className="text-xl font-extrabold text-brand-dark mt-1 block">
              {formatCurrency(monthly, lang)}
              <span className="text-xs font-normal text-brand-dark/60 ms-1">
                /{t("شهر", "mo")}
              </span>
            </span>
          </div>

          <div className="rounded-2xl border border-brand-border bg-brand-light/60 p-4">
            <span className="text-[11px] font-bold text-brand-dark/60 block">
              {t("الأقساط المتبقية:", "Remaining Terms:")}
            </span>
            <span className="text-xl font-extrabold text-brand-dark mt-1 block">
              {formatNumber(remaining, lang)}{" "}
              <span className="text-xs font-normal text-brand-dark/60">
                {t("شهراً", "months")}
              </span>
            </span>
          </div>
        </div>

        {/* Seller Info Strip */}
        {data.sellerName && (
          <div className="flex flex-wrap items-center justify-between text-xs bg-brand-light/70 rounded-2xl p-4 border border-brand-border/60 gap-3">
            <div>
              <span className="text-brand-dark/50 block text-[11px]">
                {t("اسم البائع المعلن:", "Seller Name:")}
              </span>
              <span className="font-bold text-brand-dark">{data.sellerName}</span>
            </div>
            <div>
              <span className="text-brand-dark/50 block text-[11px]">
                {t("رقم التواصل (للمراجعة فقط):", "Contact Phone (Admin review only):")}
              </span>
              <span className="font-bold text-brand-dark" dir="ltr">{data.sellerPhone || "-"}</span>
            </div>
            {data.sellerEmail && (
              <div>
                <span className="text-brand-dark/50 block text-[11px]">
                  {t("البريد الإلكتروني:", "Email:")}
                </span>
                <span className="font-bold text-brand-dark">{data.sellerEmail}</span>
              </div>
            )}
          </div>
        )}

        {/* Specifications List */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-brand-light/40 rounded-2xl p-4 border border-brand-border/60">
          <div>
            <span className="text-brand-dark/50 block text-[11px]">
              {t("الكيلومترات:", "Mileage:")}
            </span>
            <span className="font-bold text-brand-dark">
              {formatNumber(data.mileageKm || 0, lang)} {t("كم", "km")}
            </span>
          </div>

          <div>
            <span className="text-brand-dark/50 block text-[11px]">
              {t("ناقل الحركة:", "Transmission:")}
            </span>
            <span className="font-bold text-brand-dark">
              {data.transmission === "automatic"
                ? t("أوتوماتيك", "Automatic")
                : t("مانيوال", "Manual")}
            </span>
          </div>

          <div>
            <span className="text-brand-dark/50 block text-[11px]">
              {t("جهة التمويل:", "Financing Company:")}
            </span>
            <span className="font-bold text-brand-dark">
              {data.financingCompany || "-"}
            </span>
          </div>

          <div>
            <span className="text-brand-dark/50 block text-[11px]">
              {t("إجمالي المديونية:", "Total Debt:")}
            </span>
            <span className="font-bold text-brand-blue">
              {formatCurrency(totalDebt, lang)}
            </span>
          </div>
        </div>

        {/* Photos Preview */}
        {data.images && data.images.length > 0 && (
          <div>
            <span className="text-xs font-bold text-brand-dark block mb-2">
              {t("الصور المرفقة", "Attached Photos")} ({data.images.length})
            </span>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {data.images.map((img, i) => (
                <img
                  key={i}
                  src={img}
                  alt={`Car preview ${i + 1}`}
                  className="h-16 w-24 rounded-xl object-cover border border-brand-border flex-shrink-0"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mandatory Statutory Acknowledgement */}
      <div className="rounded-2xl border-2 border-brand-blue/30 bg-blue-50/60 p-5">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={!!data.legalAcknowledged}
            onChange={(e) => onChange({ legalAcknowledged: e.target.checked })}
            className="mt-1 h-5 w-5 rounded-md border-gray-300 text-brand-blue focus:ring-brand-blue"
          />
          <div className="text-xs text-brand-dark/90 leading-relaxed">
            <span className="font-bold text-brand-dark block mb-1">
              {t("إقرار والتزام بنكي قانوني ملزم *", "Binding Legal & Bank Transfer Agreement *")}
            </span>
            {t(
              "أقر بأن جميع البيانات المالية والقسط الشهري المذكور مطابقة لعقد التمويل البنكي، وأن عملية نقل الالتزام التمويلي للسيارة مشروطة بالحصول على موافقة خطية ورسمية من البنك أو شركة التمويل المالكة وفقاً للوائحها الائتمانية.",
              "I confirm that all financial metrics match the active financing agreement, and acknowledge that final ownership transfer strictly requires formal written authorization from the financing institution."
            )}
          </div>
        </label>
      </div>
    </div>
  );
}
