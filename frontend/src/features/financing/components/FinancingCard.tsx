"use client";

import React, { useState } from "react";
import { CarFinancing, ListingStatus } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { getListingStatusMeta } from "@/lib/status";
import {
  ShieldCheck,
  Calendar,
  CreditCard,
  MessageSquare,
  MessageCircle,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface WhatsAppButtonState {
  loading: boolean;
  available: boolean;
  url: string | null;
  errorMessage?: string | null;
}

interface FinancingCardProps {
  financing: CarFinancing;
  listingStatus?: ListingStatus;
  sellerName: string;
  onOpenInquiry: () => void;
  whatsapp?: WhatsAppButtonState;
}

export function FinancingCard({
  financing,
  listingStatus,
  sellerName,
  onOpenInquiry,
  whatsapp,
}: FinancingCardProps) {
  const { lang, t } = useLanguage();
  const [waAlert, setWaAlert] = useState<string | null>(null);

  const statusMeta = getListingStatusMeta(
    listingStatus || (financing.isVerified ? "approved" : "pending_review")
  );

  const handleUnavailableWhatsApp = () => {
    setWaAlert(
      whatsapp?.errorMessage ||
        t(
          "رقم هاتف البائع غير متاح أو غير صالح للتواصل عبر واتساب حالياً.",
          "Seller phone number is missing or invalid for WhatsApp contact."
        )
    );
  };

  return (
    <div className="rounded-3xl border border-brand-border bg-white p-6 sm:p-8 shadow-md">
      {/* Verification & Listing Status header */}
      <div className="flex items-center justify-between pb-5 border-b border-brand-border gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-brand-dark/50">
            {t("تفاصيل التمويل والأقساط", "Financing & Equity Details")}
          </span>
          <h3 className="text-xl font-extrabold text-brand-dark mt-1">
            {financing.financingCompany}
          </h3>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
          >
            <span>{statusMeta.label[lang]}</span>
          </span>
          {financing.isVerified && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-success">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t("تمويل موثق", "Verified Loan")}</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Financial Metrics */}
      <div className="mt-6 space-y-4">
        {/* 1. Seller Equity (الأوفر المطلوب) */}
        <div className="rounded-2xl border border-brand-orange/30 bg-orange-50/50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-dark/70">
              {t("الأوفر المطلوب للبائع (التعويض)", "Seller Compensation (Equity)")}
            </span>
            <span className="text-[11px] font-semibold text-brand-orange">
              {t("يسدد للبائع", "Paid to seller")}
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-extrabold text-brand-orange">
            {formatCurrency(financing.sellerCompensation, lang)}
          </div>
          <p className="mt-1 text-[11px] text-brand-dark/60">
            {t(
              "تعويض عادل عن الدفعة المقدمة والأقساط المسددة سابقاً.",
              "Compensation for down payment and previous installments."
            )}
          </p>
        </div>

        {/* 2. Monthly Installment */}
        <div className="rounded-2xl border border-brand-border bg-brand-light/50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-brand-dark/70">
              {t("القسط الشهري المستمر", "Monthly Installment")}
            </span>
            <span className="text-[11px] font-semibold text-brand-blue">
              {t("يسدد للبنك", "Paid to bank")}
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-extrabold text-brand-dark">
            {formatCurrency(financing.monthlyInstallment, lang)}
            <span className="text-xs font-normal text-brand-dark/60 ms-1">
              /{t("شهر", "mo")}
            </span>
          </div>
        </div>

        {/* 3. Breakdown Grid: Remaining duration & Total remaining */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-2xl border border-brand-border p-3.5 bg-white">
            <div className="flex items-center gap-1.5 text-brand-dark/50 text-[11px] font-medium">
              <Calendar className="h-3.5 w-3.5 text-brand-blue" />
              <span>{t("الأقساط المتبقية", "Remaining")}</span>
            </div>
            <div className="mt-1.5 text-base font-bold text-brand-dark">
              {formatNumber(financing.remainingInstallments, lang)}{" "}
              <span className="text-xs font-normal text-brand-dark/60">
                {t("شهراً", "months")}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border p-3.5 bg-white">
            <div className="flex items-center gap-1.5 text-brand-dark/50 text-[11px] font-medium">
              <CreditCard className="h-3.5 w-3.5 text-brand-blue" />
              <span>{t("إجمالي المديونية", "Total Debt")}</span>
            </div>
            <div className="mt-1.5 text-base font-bold text-brand-dark truncate">
              {formatCurrency(financing.totalRemainingAmount, lang)}
            </div>
          </div>
        </div>
      </div>

      {/* Financing Notes */}
      {financing.notes && (
        <div className="mt-5 rounded-2xl bg-brand-light/70 p-3 text-xs text-brand-dark/80 leading-relaxed flex items-start gap-2 border border-brand-border/60">
          <AlertCircle className="h-4 w-4 text-brand-blue flex-shrink-0 mt-0.5" />
          <span>{financing.notes}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-6 flex flex-col gap-3">
        <button
          onClick={onOpenInquiry}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-blue py-3.5 text-sm font-bold text-white shadow-md shadow-brand-blue/20 transition-all hover:bg-blue-700 active:scale-98 cursor-pointer"
        >
          <MessageSquare className="h-4 w-4" />
          <span>{t("طلب التنازل والتواصل مع البائع", "Inquire About Transfer")}</span>
        </button>

        {/* Functional WhatsApp Seller Contact Button */}
        {whatsapp?.loading ? (
          <button
            type="button"
            disabled
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366]/70 py-3 text-xs font-bold text-white cursor-wait"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t("جارٍ تجهيز رابط واتساب...", "Preparing WhatsApp link...")}</span>
          </button>
        ) : whatsapp?.available && whatsapp?.url ? (
          <a
            href={whatsapp.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] hover:bg-[#1EBE5D] py-3 text-xs font-bold text-white shadow-sm transition-all active:scale-98"
          >
            <MessageCircle className="h-4 w-4" />
            <span>
              {t("تواصل مع البائع عبر واتساب:", "Contact Seller on WhatsApp:")} {sellerName}
            </span>
          </a>
        ) : (
          <button
            type="button"
            onClick={handleUnavailableWhatsApp}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-brand-border bg-brand-light/70 py-3 text-xs font-bold text-brand-dark/70 hover:bg-brand-light transition-all cursor-pointer"
          >
            <MessageCircle className="h-4 w-4 text-brand-dark/50" />
            <span>{t("تواصل عبر واتساب", "Contact via WhatsApp")}</span>
          </button>
        )}

        {waAlert && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <span>{waAlert}</span>
          </div>
        )}
      </div>

      {/* Mandatory Regulatory Disclaimer */}
      <div className="mt-5 pt-4 border-t border-brand-border text-center">
        <p className="text-[11px] text-brand-dark/50 leading-relaxed">
          {t(
            "تنبيه: نقل التمويل مشروط بموافقة البنك أو شركة التمويل الرسمية والتحقق من أهلية المشتري الائتمانية.",
            "Notice: Loan reassignment is subject to formal credit approval and policy compliance by the financing entity."
          )}
        </p>
      </div>
    </div>
  );
}
