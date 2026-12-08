"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import {
  fetchPaymentConfig,
  PaymentConfig,
  PaymentSubmitPayload,
} from "../services/paymentService";
import {
  CreditCard,
  Upload,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  Info,
} from "lucide-react";

interface InstaPayPaymentPanelProps {
  value: PaymentSubmitPayload;
  onChange: (next: PaymentSubmitPayload) => void;
  onConfigLoaded?: (config: PaymentConfig) => void;
  rejectionReason?: string | null;
  disabled?: boolean;
}

export function InstaPayPaymentPanel({
  value,
  onChange,
  onConfigLoaded,
  rejectionReason,
  disabled = false,
}: InstaPayPaymentPanelProps) {
  const { t } = useLanguage();
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchPaymentConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        onConfigLoaded?.(cfg);
        if (!value.amount || value.amount < cfg.listing_fee_egp) {
          onChange({ ...value, amount: cfg.listing_fee_egp });
        }
      })
      .catch(() => {
        if (!active) return;
      })
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const fee = config?.listing_fee_egp ?? 200;

  return (
    <div className="space-y-6">
      <div className="border-b border-brand-border pb-4">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("دفع رسوم نشر الإعلان عبر InstaPay", "Listing Fee Payment via InstaPay")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "حوّل رسوم النشر عبر تطبيق InstaPay ثم أدخل بيانات التحويل ليتم مراجعتها وتفعيل مراجعة الإعلان.",
            "Transfer the listing fee via InstaPay, then submit your transfer details for admin verification."
          )}
        </p>
      </div>

      {rejectionReason && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block mb-0.5">
              {t("سبب رفض الدفع السابق:", "Previous Payment Rejected:")}
            </span>
            <span>{rejectionReason}</span>
          </div>
        </div>
      )}

      {/* InstaPay Instructions Box */}
      <div className="rounded-3xl border border-brand-blue/25 bg-blue-50/60 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-brand-blue text-white flex items-center justify-center">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-brand-blue uppercase">
                {t("تحويل يدوي — InstaPay", "Manual Transfer — InstaPay")}
              </span>
              <h4 className="text-sm font-extrabold text-brand-dark">
                {t("تعليمات تحويل رسوم النشر", "Transfer Instructions")}
              </h4>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-brand-orange/30 px-4 py-2 text-center">
            <span className="block text-[10px] font-bold text-brand-dark/60">
              {t("رسوم الإعلان المطلوبة", "Required Listing Fee")}
            </span>
            <span className="text-lg font-extrabold text-brand-orange">
              {fee} {t("ج.م", "EGP")}
            </span>
          </div>
        </div>

        {loadingConfig ? (
          <div className="flex items-center gap-2 text-xs text-brand-dark/60 py-2">
            <Loader2 className="h-4 w-4 animate-spin text-brand-blue" />
            <span>{t("جارٍ تحميل بيانات التحويل...", "Loading transfer details...")}</span>
          </div>
        ) : config?.configured ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {config.recipient_name && (
              <div className="rounded-2xl bg-white border border-brand-border p-3">
                <span className="block text-[10px] font-bold text-brand-dark/50">
                  {t("اسم المستلم", "Recipient Name")}
                </span>
                <span className="text-xs font-bold text-brand-dark mt-0.5 block">
                  {config.recipient_name}
                </span>
              </div>
            )}
            {config.recipient_handle && (
              <div className="rounded-2xl bg-white border border-brand-border p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-brand-dark/50">
                    {t("حساب InstaPay", "InstaPay Handle")}
                  </span>
                  <span className="text-xs font-bold text-brand-blue font-mono truncate block" dir="ltr">
                    {config.recipient_handle}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy("handle", config.recipient_handle)}
                  className="p-1.5 rounded-lg bg-brand-light text-brand-dark hover:bg-brand-border/50 cursor-pointer"
                  title={t("نسخ", "Copy")}
                >
                  {copiedKey === "handle" ? (
                    <Check className="h-3.5 w-3.5 text-status-success" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
            {config.recipient_phone && (
              <div className="rounded-2xl bg-white border border-brand-border p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-brand-dark/50">
                    {t("رقم هاتف InstaPay", "InstaPay Phone")}
                  </span>
                  <span className="text-xs font-bold text-brand-dark font-mono block" dir="ltr">
                    {config.recipient_phone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy("phone", config.recipient_phone)}
                  className="p-1.5 rounded-lg bg-brand-light text-brand-dark hover:bg-brand-border/50 cursor-pointer"
                  title={t("نسخ", "Copy")}
                >
                  {copiedKey === "phone" ? (
                    <Check className="h-3.5 w-3.5 text-status-success" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800 flex items-start gap-2">
            <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              {t(
                "لم يتم ضبط بيانات حساب InstaPay للمستلم في إعدادات الخادم بعد (INSTAPAY_RECIPIENT_HANDLE / INSTAPAY_RECIPIENT_PHONE).",
                "InstaPay recipient details are not configured yet in backend environment settings."
              )}
            </span>
          </div>
        )}

        <ul className="text-xs text-brand-dark/80 space-y-1.5 pt-1">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-brand-blue shrink-0" />
            <span>
              {t(
                `يرجى تحويل المبلغ المطلوب بالضبط (${fee} ج.م).`,
                `Please transfer the exact required amount (${fee} EGP).`
              )}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-brand-blue shrink-0" />
            <span>
              {t(
                "احتفظ برقم مرجع العملية (Reference Number) وصورة إيصال التحويل وأدخلها أدناه.",
                "Keep the transaction reference number and receipt screenshot and submit them below."
              )}
            </span>
          </li>
        </ul>
      </div>

      {/* Payment Details Form Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("اسم المحوِّل بالكامل *", "Sender's Full Name *")}
          </label>
          <input
            type="text"
            required
            disabled={disabled}
            value={value.senderName}
            onChange={(e) => onChange({ ...value, senderName: e.target.value })}
            placeholder={t("الاسم الظاهر في التحويل", "Name shown on InstaPay transfer")}
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("رقم هاتف أو معرف InstaPay للمُرسِل *", "Sender's InstaPay Phone or Handle *")}
          </label>
          <input
            type="text"
            required
            disabled={disabled}
            value={value.senderInstapayIdentifier}
            onChange={(e) =>
              onChange({ ...value, senderInstapayIdentifier: e.target.value })
            }
            placeholder={t("مثال: 01012345678 أو user@instapay", "e.g. 01012345678 or user@instapay")}
            dir="ltr"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("رقم العملية / المرجع (Reference) *", "Transaction / Reference Number *")}
          </label>
          <input
            type="text"
            required
            disabled={disabled}
            value={value.transactionReference}
            onChange={(e) =>
              onChange({ ...value, transactionReference: e.target.value })
            }
            placeholder="e.g. 43381290412"
            dir="ltr"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark font-mono focus:border-brand-blue focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("تاريخ التحويل *", "Transfer Date *")}
          </label>
          <input
            type="date"
            required
            disabled={disabled}
            value={value.transferDate}
            onChange={(e) =>
              onChange({ ...value, transferDate: e.target.value })
            }
            dir="ltr"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("المبلغ المحوَّل (ج.م) *", "Transferred Amount (EGP) *")}
          </label>
          <input
            type="number"
            min={fee}
            step="1"
            required
            disabled={disabled}
            value={value.amount}
            onChange={(e) =>
              onChange({ ...value, amount: Number(e.target.value) })
            }
            dir="ltr"
            className="w-full rounded-xl border border-brand-border bg-white px-3.5 py-2.5 text-xs text-brand-dark font-bold focus:border-brand-blue focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-brand-dark mb-1.5">
            {t("صورة إيصال التحويل (مُوصى به بشدة)", "Payment Receipt Screenshot (Recommended)")}
          </label>
          <label className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-brand-border bg-brand-light/40 px-3.5 py-2.5 text-xs text-brand-dark/70 hover:bg-brand-light cursor-pointer">
            <span className="truncate">
              {value.receiptFile
                ? value.receiptFile.name
                : t("اختر صورة الإيصال (JPG/PNG/WebP)", "Choose receipt image (JPG/PNG/WebP)")}
            </span>
            <Upload className="h-4 w-4 text-brand-blue shrink-0" />
            <input
              type="file"
              disabled={disabled}
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                onChange({ ...value, receiptFile: file });
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
