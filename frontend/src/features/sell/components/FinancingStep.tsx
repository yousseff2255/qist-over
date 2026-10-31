"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { SellFormData } from "../types/sellForm.types";
import { Landmark, Calculator, AlertCircle } from "lucide-react";

interface FinancingStepProps {
  data: Partial<SellFormData>;
  onChange: (partial: Partial<SellFormData>) => void;
}

const FINANCING_COMPANIES = [
  "البنك الأهلي المصري",
  "بنك مصر",
  "بنك القاهرة",
  "البنك التجاري الدولي (CIB)",
  "بنك QNB الأهلي",
  "كونتكت للتمويل (Contact)",
  "درايف للتمويل (Drive)",
  "فاليو (valU)",
  "شركة تأجير تمويلي أخرى",
  "بنك آخر",
];

export function FinancingStep({ data, onChange }: FinancingStepProps) {
  const { lang, t } = useLanguage();

  const monthly = data.monthlyInstallment || 0;
  const remaining = data.remainingInstallments || 0;
  const equity = data.sellerCompensation || 0;
  const totalRemainingDebt = monthly * remaining;
  const totalBuyerCommitment = equity + totalRemainingDebt;

  return (
    <div className="space-y-6">
      <div className="border-b border-brand-border pb-4">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("بيانات التمويل والأوفر المطلوب", "Financing & Seller Equity")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "حدد بدقة القسط الشهري، عدد الشهور المتبقية، ومبلغ التعويض (الأوفر) الذي ترغب في استلامه من المشتري.",
            "Accurately specify your monthly installment, remaining months, and requested compensation equity."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Financing Company */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("جهة التمويل أو البنك المالك للعقد *", "Financing Bank or Lender *")}
          </label>
          <select
            value={data.financingCompany || ""}
            onChange={(e) => onChange({ financingCompany: e.target.value })}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          >
            <option value="">{t("اختر جهة التمويل", "Select Financing Entity")}</option>
            {FINANCING_COMPANIES.map((comp) => (
              <option key={comp} value={comp}>
                {comp}
              </option>
            ))}
          </select>
        </div>

        {/* Monthly Installment */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("القسط الشهري الحالي (جنيه مصري) *", "Monthly Installment (EGP) *")}
          </label>
          <input
            type="number"
            min="500"
            step="100"
            value={data.monthlyInstallment ?? ""}
            onChange={(e) =>
              onChange({ monthlyInstallment: Number(e.target.value) })
            }
            placeholder="مثال: 12500"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* Remaining Installments */}
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("عدد الأقساط المتبقية (بالشهور) *", "Remaining Installments (Months) *")}
          </label>
          <input
            type="number"
            min="1"
            max="120"
            value={data.remainingInstallments ?? ""}
            onChange={(e) =>
              onChange({ remainingInstallments: Number(e.target.value) })
            }
            placeholder="مثال: 36"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
          />
        </div>

        {/* Seller Compensation / Equity (الأوفر) */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t(
              "مبلغ الأوفر المطلوب للبائع (جنيه مصري) *",
              "Requested Seller Equity / Compensation (EGP) *"
            )}
          </label>
          <input
            type="number"
            min="0"
            step="5000"
            value={data.sellerCompensation ?? ""}
            onChange={(e) =>
              onChange({ sellerCompensation: Number(e.target.value) })
            }
            placeholder="المبلغ الذي ترغب باسترداده من المشتري (مثال: 250000)"
            className="w-full rounded-xl border-2 border-brand-orange/40 bg-white px-3.5 py-3 text-sm font-bold text-brand-orange shadow-2xs focus:border-brand-orange focus:outline-none"
          />
          <p className="text-[11px] text-brand-dark/50 mt-1">
            {t(
              "هذا المبلغ يسدده المشتري لك نقداً عند توقيع التنازل في البنك.",
              "This sum is paid directly to you by the buyer upon bank transfer signing."
            )}
          </p>
        </div>
      </div>

      {/* Dynamic Financial Calculation Preview Box */}
      <div className="rounded-2xl border border-brand-border bg-brand-light/60 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Calculator className="h-4 w-4 text-brand-blue" />
          <h4 className="text-xs font-bold text-brand-dark uppercase tracking-wider">
            {t("الملخص المالي التلقائي للعرض", "Automatic Financial Calculation")}
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-white rounded-xl p-3 border border-brand-border">
            <span className="text-brand-dark/50 block text-[11px]">
              {t("الأوفر للبائع:", "Seller Equity:")}
            </span>
            <span className="text-sm font-bold text-brand-orange">
              {formatCurrency(equity, lang)}
            </span>
          </div>

          <div className="bg-white rounded-xl p-3 border border-brand-border">
            <span className="text-brand-dark/50 block text-[11px]">
              {t("إجمالي الأقساط للبنك:", "Remaining Debt to Bank:")}
            </span>
            <span className="text-sm font-bold text-brand-dark">
              {formatCurrency(totalRemainingDebt, lang)}
            </span>
          </div>

          <div className="bg-white rounded-xl p-3 border border-brand-border">
            <span className="text-brand-dark/50 block text-[11px]">
              {t("التكلفة الإجمالية على المشتري:", "Total Buyer Commitment:")}
            </span>
            <span className="text-sm font-bold text-brand-blue">
              {formatCurrency(totalBuyerCommitment, lang)}
            </span>
          </div>
        </div>
      </div>

      {/* Financing Notes */}
      <div>
        <label className="block text-xs font-bold text-brand-dark mb-1.5">
          {t("ملاحظات تمويلية أو شروط إضافية", "Financing Notes & Requirements")}
        </label>
        <textarea
          rows={2}
          value={data.financingNotes || ""}
          onChange={(e) => onChange({ financingNotes: e.target.value })}
          placeholder={t(
            "مثال: مسدد 24 قسطاً بانتظام، التأمين الشامل ساري، إمكانية المعاينة في التجمع الخامس...",
            "e.g. 24 installments paid on time, active comprehensive insurance..."
          )}
          className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark shadow-2xs focus:border-brand-blue focus:outline-none"
        />
      </div>
    </div>
  );
}
