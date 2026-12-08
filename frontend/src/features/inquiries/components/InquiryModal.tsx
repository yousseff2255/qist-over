"use client";

import React, { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency } from "@/lib/utils";
import { X, Send, CheckCircle2, ShieldCheck, AlertCircle } from "lucide-react";
import { submitInquiry } from "../services/inquiryService";

interface InquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  carId: string;
  carTitle: string;
  sellerEquity: number;
  monthlyInstallment: number;
}

export function InquiryModal({
  isOpen,
  onClose,
  carId,
  carTitle,
  sellerEquity,
  monthlyInstallment,
}: InquiryModalProps) {
  const { lang, t } = useLanguage();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone || !agreed || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      await submitInquiry({
        listingId: carId,
        buyerName: name,
        buyerPhone: phone,
        buyerEmail: email || undefined,
        message: message || undefined,
      });
      setSubmitted(true);
    } catch (err: any) {
      console.error("Failed to submit inquiry:", err);
      setErrorMsg(
        err.message ||
          t(
            "حدث خطأ أثناء إرسال الاستفسار. يرجى المحاولة مرة أخرى.",
            "Failed to submit inquiry. Please try again."
          )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setName("");
    setPhone("");
    setEmail("");
    setMessage("");
    setAgreed(false);
    setSubmitted(false);
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl transition-all">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-brand-border px-6 py-4 bg-brand-light/50">
          <div>
            <span className="text-[11px] font-bold text-brand-blue uppercase tracking-wider">
              {t("طلب التنازل والتواصل", "Transfer Inquiry")}
            </span>
            <h3 className="text-base font-bold text-brand-dark line-clamp-1 mt-0.5">
              {carTitle}
            </h3>
          </div>
          <button
            onClick={handleResetAndClose}
            className="rounded-full p-1.5 text-brand-dark/50 hover:bg-brand-border transition-colors"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          /* Success Screen */
          <div className="p-8 text-center flex flex-col items-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-status-success mb-4">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h4 className="text-xl font-extrabold text-brand-dark">
              {t("تم إرسال طلبك للبائع بنجاح!", "Inquiry Sent Successfully!")}
            </h4>
            <p className="mt-2 text-xs text-brand-dark/70 max-w-sm leading-relaxed">
              {t(
                "سيتواصل معك البائع قريباً للترتيب للمعاينة الفنية والتنسيق مع جهة التمويل لنقل العقد.",
                "The car owner will contact you shortly to coordinate vehicle inspection and lender transfer paperwork."
              )}
            </p>
            <button
              onClick={handleResetAndClose}
              className="mt-6 inline-flex rounded-xl bg-brand-dark px-6 py-2.5 text-xs font-bold text-white transition hover:bg-brand-blue"
            >
              {t("إغلاق", "Close")}
            </button>
          </div>
        ) : (
          /* Form Screen */
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Quick summary strip */}
            <div className="rounded-2xl bg-brand-light/70 border border-brand-border/60 p-3 flex justify-between text-xs">
              <div>
                <span className="text-brand-dark/60 block text-[11px]">
                  {t("الأوفر المطلوب:", "Seller Equity:")}
                </span>
                <span className="font-bold text-brand-orange">
                  {formatCurrency(sellerEquity, lang)}
                </span>
              </div>
              <div className="text-end">
                <span className="text-brand-dark/60 block text-[11px]">
                  {t("القسط الشهري:", "Monthly:")}
                </span>
                <span className="font-bold text-brand-dark">
                  {formatCurrency(monthlyInstallment, lang)}
                </span>
              </div>
            </div>

            {/* Name */}
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                {t("الاسم الكامل *", "Full Name *")}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("اكتب اسمك الثلاثي", "Your full name")}
                className="w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-xs text-brand-dark focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/10"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                {t("رقم الهاتف المحمول (واتساب) *", "Phone Number (WhatsApp) *")}
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-xs text-brand-dark focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/10 text-left"
                dir="ltr"
              />
            </div>

            {/* Email (optional) */}
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                {t("البريد الإلكتروني (اختياري)", "Email Address (Optional)")}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@mail.com"
                className="w-full rounded-xl border border-brand-border px-3.5 py-2.5 text-xs text-brand-dark focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/10 text-left"
                dir="ltr"
              />
            </div>

            {/* Message */}
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1">
                {t("رسالة إضافية للبائع", "Additional Message")}
              </label>
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t(
                  "أي استفسار بشأن موعد المعاينة أو جهة التمويل...",
                  "Any question regarding inspection timing or financing..."
                )}
                className="w-full rounded-xl border border-brand-border px-3.5 py-2 text-xs text-brand-dark focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/10"
              />
            </div>

            {/* Mandatory Acknowledgement */}
            <div className="rounded-xl border border-brand-border bg-brand-light/50 p-3">
              <label className="flex items-start gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  required
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded-sm border-gray-300 text-brand-blue focus:ring-brand-blue"
                />
                <span className="text-[11px] text-brand-dark/80 leading-relaxed">
                  {t(
                    "أقر بعلمي التام بأن التنازل النهائي يخضع لموافقة جهة التمويل والتحقق من المستندات الائتمانية المقررة.",
                    "I acknowledge that formal loan transfer requires final lender credit approval and document verification."
                  )}
                </span>
              </label>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Submit CTA */}
            <button
              type="submit"
              disabled={submitting || !agreed}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue py-3 text-xs font-bold text-white shadow-md transition hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {submitting
                  ? t("جارٍ الإرسال...", "Sending...")
                  : t("تأكيد وإرسال الطلب", "Confirm & Send Inquiry")}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
