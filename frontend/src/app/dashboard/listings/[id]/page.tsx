"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { CarListing } from "@/types";
import { fetchMyListingById } from "@/features/cars/services/carService";
import {
  fetchOwnListingPayment,
  PaymentDetail,
  PaymentSubmitPayload,
  submitListingPayment,
} from "@/features/payments/services/paymentService";
import { InstaPayPaymentPanel } from "@/features/payments/components/InstaPayPaymentPanel";
import { CarImageGallery } from "@/features/cars/components/CarImageGallery";
import { CarSpecsTable } from "@/features/cars/components/CarSpecsTable";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { getSellerWorkflowStatusMeta } from "@/lib/status";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  AlertCircle,
  ExternalLink,
  Lock,
  CheckCircle2,
  CreditCard,
} from "lucide-react";

export default function SellerListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { lang, t, dir } = useLanguage();
  const { user, token, isLoading: authLoading } = useAuth();
  const ArrowBackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  const [car, setCar] = useState<CarListing | null>(null);
  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [paymentForm, setPaymentForm] = useState<PaymentSubmitPayload>({
    senderName: "",
    senderInstapayIdentifier: "",
    transactionReference: "",
    transferDate: new Date().toISOString().slice(0, 10),
    amount: 200,
    receiptFile: null,
  });
  const [expectedFee, setExpectedFee] = useState<number>(200);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);

  const loadDetails = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [listingRes, paymentRes] = await Promise.all([
        fetchMyListingById(token, id),
        fetchOwnListingPayment(id, token).catch(() => null),
      ]);
      setCar(listingRes);
      setPayment(paymentRes);
      if (listingRes && !paymentForm.senderName) {
        setPaymentForm((prev) => ({
          ...prev,
          senderName: listingRes.seller.name || "",
        }));
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          t("تعذر تحميل تفاصيل الإعلان.", "Failed to load listing details.")
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id]);

  useEffect(() => {
    if (authLoading) return;
    if (!token || !id) {
      setLoading(false);
      return;
    }
    loadDetails();
  }, [authLoading, token, id, loadDetails]);

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !id || submittingPayment) return;
    setPaymentError(null);
    setPaymentSuccess(null);

    if (
      paymentForm.senderName.trim().length < 2 ||
      paymentForm.senderInstapayIdentifier.trim().length < 3 ||
      paymentForm.transactionReference.trim().length < 3 ||
      !paymentForm.transferDate
    ) {
      setPaymentError(
        t(
          "يرجى استكمال جميع بيانات تحويل InstaPay المطلوبة.",
          "Please fill in all required InstaPay transfer fields."
        )
      );
      return;
    }
    if (!paymentForm.amount || Number(paymentForm.amount) < expectedFee) {
      setPaymentError(
        t(
          `يجب أن لا يقل المبلغ عن ${expectedFee} ج.م.`,
          `Amount must be at least ${expectedFee} EGP.`
        )
      );
      return;
    }

    setSubmittingPayment(true);
    try {
      await submitListingPayment(id, paymentForm, token);
      setPaymentSuccess(
        t(
          "تم إرسال بيانات الدفع بنجاح وهي الآن بانتظار تحقق الإدارة.",
          "Payment details submitted and awaiting admin verification."
        )
      );
      await loadDetails();
    } catch (err: any) {
      setPaymentError(
        err?.message ||
          t("فشل إرسال بيانات الدفع.", "Failed to submit payment details.")
      );
    } finally {
      setSubmittingPayment(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-brand-blue" />
        <p className="mt-3 text-xs font-semibold text-brand-dark/70">
          {t("جارٍ تحميل تفاصيل الإعلان...", "Loading listing details...")}
        </p>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] py-16 px-4">
        <div className="mx-auto max-w-md rounded-3xl border border-brand-border bg-white p-8 text-center shadow-lg">
          <Lock className="mx-auto h-10 w-10 text-brand-blue mb-3" />
          <h2 className="text-lg font-bold text-brand-dark">
            {t("تسجيل الدخول مطلوب", "Sign In Required")}
          </h2>
          <p className="mt-2 text-xs text-brand-dark/70">
            {t(
              "يجب تسجيل الدخول بحساب مالك الإعلان لعرض هذه الصفحة.",
              "Please sign in with the listing owner account to view this page."
            )}
          </p>
          <Link
            href={`/login?redirect=/dashboard/listings/${id}`}
            className="mt-5 inline-flex rounded-xl bg-brand-blue px-6 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition"
          >
            {t("تسجيل الدخول", "Sign In")}
          </Link>
        </div>
      </div>
    );
  }

  if (errorMsg || !car) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] py-16 px-4">
        <div className="mx-auto max-w-md rounded-3xl border border-brand-border bg-white p-8 text-center shadow-xs">
          <AlertCircle className="mx-auto h-10 w-10 text-status-error mb-3" />
          <h2 className="text-lg font-bold text-brand-dark">
            {t("الإعلان غير متاح", "Listing Not Found")}
          </h2>
          <p className="mt-2 text-xs text-brand-dark/70">
            {errorMsg ||
              t(
                "لم يتم العثور على الإعلان أو أنه لا يتبع حسابك.",
                "Listing was not found or does not belong to your account."
              )}
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-dark px-5 py-2.5 text-xs font-bold text-white"
          >
            <ArrowBackIcon className="h-4 w-4" />
            <span>{t("العودة إلى إعلاناتي", "Back to My Listings")}</span>
          </Link>
        </div>
      </div>
    );
  }

  const statusMeta = getSellerWorkflowStatusMeta(car.status, car.paymentStatus);
  const canSubmitOrResubmitPayment =
    car.status === "pending_payment" &&
    (!car.paymentStatus || car.paymentStatus === "unpaid" || car.paymentStatus === "rejected");

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-bold text-brand-dark/70 hover:text-brand-blue"
          >
            <ArrowBackIcon className="h-4 w-4" />
            <span>{t("العودة إلى إعلاناتي", "Back to My Listings")}</span>
          </Link>

          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${statusMeta.badgeClass}`}
            >
              {statusMeta.label[lang]}
            </span>
            {car.status === "approved" && (
              <Link
                href={`/cars/${car.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{t("عرض الإعلان في السوق", "View Public Listing")}</span>
              </Link>
            )}
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark mb-6">
          {car.title[lang]}
        </h1>

        {paymentSuccess && (
          <div className="mb-6 rounded-2xl border border-green-200 bg-green-50 p-4 text-xs text-green-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
            <span>{paymentSuccess}</span>
          </div>
        )}

        {car.verificationNote && (
          <div className="mb-6 rounded-2xl border border-brand-border bg-white p-4 text-xs text-brand-dark">
            <span className="font-bold text-brand-blue">
              {t("ملاحظة المراجعة الإدارية:", "Moderation Note:")}
            </span>{" "}
            {car.verificationNote}
          </div>
        )}

        {/* Payment Submission / Resubmission Section if Unpaid or Rejected */}
        {canSubmitOrResubmitPayment && (
          <form
            onSubmit={handlePaymentSubmit}
            className="mb-8 rounded-3xl border border-brand-border bg-white p-6 sm:p-8 shadow-sm space-y-6"
          >
            {paymentError && (
              <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{paymentError}</span>
              </div>
            )}

            <InstaPayPaymentPanel
              value={paymentForm}
              onChange={setPaymentForm}
              onConfigLoaded={(cfg) => setExpectedFee(cfg.listing_fee_egp)}
              rejectionReason={payment?.rejection_reason || car.paymentRejectionReason}
              disabled={submittingPayment}
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingPayment}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-orange px-6 py-3 text-xs font-bold text-white hover:bg-[#E5300E] transition shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <CreditCard className="h-4 w-4" />
                <span>
                  {submittingPayment
                    ? t("جارٍ إرسال بيانات الدفع...", "Submitting Payment...")
                    : car.paymentStatus === "rejected"
                    ? t("إعادة إرسال بيانات الدفع", "Resubmit Payment Details")
                    : t("تأكيد وإرسال بيانات الدفع", "Submit Payment Details")}
                </span>
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <CarImageGallery
              images={car.images}
              title={car.title[lang]}
              isVerified={car.financing.isVerified}
            />
            <CarSpecsTable car={car} />
          </div>

          <aside className="lg:col-span-5 space-y-6">
            <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-brand-dark border-b border-brand-border pb-3">
                {t("ملخص التمويل والحالة", "Financing & Status Summary")}
              </h2>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-brand-border/60 gap-2">
                  <span className="text-brand-dark/60">{t("الحالة الحالية", "Current Status")}</span>
                  <span className={`rounded-full px-2.5 py-0.5 font-bold ${statusMeta.badgeClass}`}>
                    {statusMeta.label[lang]}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-brand-border/60">
                  <span className="text-brand-dark/60">{t("جهة التمويل", "Lender")}</span>
                  <span className="font-bold text-brand-dark">{car.financing.financingCompany}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-brand-border/60">
                  <span className="text-brand-dark/60">{t("الأوفر المطلوب", "Seller Equity")}</span>
                  <span className="font-bold text-brand-orange">
                    {formatCurrency(car.financing.sellerCompensation, lang)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-brand-border/60">
                  <span className="text-brand-dark/60">{t("القسط الشهري", "Monthly Installment")}</span>
                  <span className="font-bold text-brand-dark">
                    {formatCurrency(car.financing.monthlyInstallment, lang)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-brand-border/60">
                  <span className="text-brand-dark/60">{t("الأقساط المتبقية", "Remaining")}</span>
                  <span className="font-bold text-brand-dark">
                    {formatNumber(car.financing.remainingInstallments, lang)} {t("شهر", "months")}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-brand-dark/60">{t("إجمالي المديونية", "Total Remaining")}</span>
                  <span className="font-bold text-brand-dark">
                    {formatCurrency(car.financing.totalRemainingAmount, lang)}
                  </span>
                </div>
              </div>
            </div>

            {payment && (
              <div className="rounded-3xl border border-brand-border bg-white p-6 shadow-sm space-y-3 text-xs">
                <h3 className="text-sm font-bold text-brand-dark border-b border-brand-border pb-2.5">
                  {t("تفاصيل آخر تحويل InstaPay", "Latest InstaPay Transfer Details")}
                </h3>
                <div className="flex justify-between">
                  <span className="text-brand-dark/60">{t("اسم المحوِّل:", "Sender:")}</span>
                  <span className="font-bold">{payment.sender_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-dark/60">{t("معرف InstaPay:", "Identifier:")}</span>
                  <span className="font-mono" dir="ltr">{payment.sender_instapay_identifier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-dark/60">{t("رقم المرجع:", "Reference:")}</span>
                  <span className="font-mono font-bold" dir="ltr">{payment.transaction_reference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-dark/60">{t("المبلغ:", "Amount:")}</span>
                  <span className="font-bold text-brand-orange">{payment.amount} {payment.currency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-dark/60">{t("تاريخ التحويل:", "Date:")}</span>
                  <span dir="ltr">{payment.transfer_date}</span>
                </div>
                {payment.receipt_url && (
                  <div className="pt-2">
                    <span className="block text-brand-dark/60 mb-1.5">{t("إيصال التحويل:", "Receipt:")}</span>
                    <a href={payment.receipt_url} target="_blank" rel="noopener noreferrer">
                      <img
                        src={payment.receipt_url}
                        alt="Payment Receipt"
                        className="w-full max-h-52 object-contain rounded-xl border border-brand-border bg-slate-50"
                      />
                    </a>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
