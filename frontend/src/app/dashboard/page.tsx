"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { CarListing } from "@/types";
import { fetchMyListings } from "@/features/cars/services/carService";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { getSellerWorkflowStatusMeta } from "@/lib/status";
import {
  Car,
  PlusCircle,
  Eye,
  RefreshCw,
  Sparkles,
  Search,
  Lock,
  LogIn,
  UserPlus,
  Loader2,
  AlertCircle,
  ImageOff,
  ExternalLink,
} from "lucide-react";

export default function UserDashboardPage() {
  const { lang, t } = useLanguage();
  const { user, token, isLoading: authLoading } = useAuth();

  const [listings, setListings] = useState<CarListing[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMyListings = useCallback(async () => {
    if (!token) {
      setListings([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchMyListings(token, 1, 50);
      setListings(res.items);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          t(
            "تعذر تحميل إعلاناتك. يرجى المحاولة مرة أخرى.",
            "Could not load your listings. Please try again."
          )
      );
      setListings([]);
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    if (user && token) {
      loadMyListings();
    }
  }, [user, token, loadMyListings]);

  const totalCount = listings.length;
  const pendingCount = listings.filter((c) => c.status === "pending_review").length;
  const approvedCount = listings.filter((c) => c.status === "approved").length;
  const rejectedCount = listings.filter((c) => c.status === "rejected").length;

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-brand-blue" />
        <p className="mt-3 text-xs font-semibold text-brand-dark/70">
          {t("جارٍ تحميل لوحة التحكم...", "Loading dashboard...")}
        </p>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] py-16 px-4">
        <div className="mx-auto max-w-lg rounded-3xl border border-brand-border bg-white p-8 sm:p-10 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue mb-5">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-brand-dark">
            {t("تسجيل الدخول لعرض إعلاناتي", "Sign In to View My Listings")}
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm text-brand-dark/70 leading-relaxed">
            {t(
              "سجل الدخول لمتابعة السيارات التي قمت بعرضها، ومعرفة حالة المراجعة والاعتماد لكل إعلان في أي وقت.",
              "Sign in to view all vehicles you have submitted and track each listing's review status."
            )}
          </p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/login?redirect=/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-blue px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition"
            >
              <LogIn className="h-4 w-4" />
              <span>{t("تسجيل الدخول", "Sign In")}</span>
            </Link>
            <Link
              href="/register?redirect=/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-light px-6 py-3 text-xs font-bold text-brand-dark hover:bg-white transition"
            >
              <UserPlus className="h-4 w-4 text-brand-orange" />
              <span>{t("إنشاء حساب جديد", "Register")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Dashboard Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-8 border-b border-brand-border gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue/10 px-3.5 py-1 text-xs font-bold text-brand-blue mb-2">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t("بوابة البائع — إعلاناتي", "Seller Portal — My Listings")}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight">
              {t("إعلاناتي وحالة المراجعة", "My Submitted Listings")}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-brand-dark/70">
              {t(
                "متابعة كافة السيارات التي قدمتها باسم حسابك وحالتها الفعلية في المنصة.",
                "Track all financed cars associated with your account and their live review status."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadMyListings}
              disabled={loading}
              className="p-2.5 rounded-xl border border-brand-border bg-white text-brand-dark hover:bg-brand-light transition shadow-2xs disabled:opacity-50 cursor-pointer"
              title={t("تحديث", "Refresh")}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/sell"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{t("عرض سيارة جديدة", "List a Car")}</span>
            </Link>
            <Link
              href="/cars"
              className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-white px-4 py-2.5 text-xs font-bold text-brand-dark hover:bg-brand-light transition shadow-2xs"
            >
              <Search className="h-4 w-4" />
              <span>{t("تصفح السوق", "Marketplace")}</span>
            </Link>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-xs">
            <span className="text-xs font-bold text-brand-dark/60 block">
              {t("إجمالي إعلاناتي", "Total Submitted")}
            </span>
            <div className="text-2xl font-extrabold text-brand-dark mt-1">{totalCount}</div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
            <span className="text-xs font-bold text-amber-800 block">
              {t("قيد المراجعة", "Pending review")}
            </span>
            <div className="text-2xl font-extrabold text-brand-orange mt-1">{pendingCount}</div>
          </div>
          <div className="rounded-2xl border border-green-200 bg-green-50/50 p-4 shadow-xs">
            <span className="text-xs font-bold text-green-800 block">
              {t("معتمد", "Approved")}
            </span>
            <div className="text-2xl font-extrabold text-status-success mt-1">{approvedCount}</div>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50/40 p-4 shadow-xs">
            <span className="text-xs font-bold text-red-700 block">
              {t("مرفوض", "Rejected")}
            </span>
            <div className="text-2xl font-extrabold text-status-error mt-1">{rejectedCount}</div>
          </div>
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Listings List */}
        <div className="mt-8 space-y-4">
          {loading ? (
            <div className="rounded-3xl border border-brand-border bg-white p-12 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-brand-blue" />
              <p className="mt-3 text-xs font-semibold text-brand-dark/60">
                {t("جارٍ تحميل إعلاناتك...", "Loading your listings...")}
              </p>
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-brand-border bg-white p-12 text-center">
              <Car className="mx-auto h-12 w-12 text-brand-dark/25 mb-3" />
              <h3 className="text-base font-bold text-brand-dark">
                {t("لم تقم بإضافة أي إعلانات بعد", "No submitted listings yet")}
              </h3>
              <p className="mt-1 text-xs text-brand-dark/60 max-w-md mx-auto">
                {t(
                  "ابدأ بعرض سيارتك الممولة الآن ليتمكن فريق الإدارة من مراجعتها ونشرها في السوق.",
                  "Submit your financed vehicle today to have it reviewed and published on the marketplace."
                )}
              </p>
              <Link
                href="/sell"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-orange px-6 py-2.5 text-xs font-bold text-white hover:bg-[#E5300E] transition shadow-xs"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{t("عرض سيارة للبيع", "List Your Car")}</span>
              </Link>
            </div>
          ) : (
            listings.map((car) => {
              const statusMeta = getSellerWorkflowStatusMeta(car.status, car.paymentStatus);
              const primaryImage = car.images && car.images.length > 0 ? car.images[0] : null;
              const isApproved = car.status === "approved";
              const needsPayment =
                car.status === "pending_payment" &&
                (car.paymentStatus === "unpaid" || car.paymentStatus === "rejected" || !car.paymentStatus);

              return (
                <div
                  key={car.id}
                  className="rounded-3xl border border-brand-border bg-white p-5 sm:p-6 shadow-xs hover:border-brand-dark/20 transition-all"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="flex items-start sm:items-center gap-4">
                      <div className="h-20 w-28 sm:h-24 sm:w-36 rounded-2xl overflow-hidden border border-brand-border bg-slate-100 flex-shrink-0 flex items-center justify-center">
                        {primaryImage ? (
                          <img
                            src={primaryImage}
                            alt={car.title[lang]}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageOff className="h-6 w-6 text-brand-dark/30" />
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label[lang]}
                          </span>
                          <span className="text-xs font-semibold text-brand-blue bg-blue-50 px-2 py-0.5 rounded-md">
                            {car.financing.financingCompany}
                          </span>
                          <span className="text-xs text-brand-dark/50">
                            {car.city[lang]} • {car.year}
                          </span>
                        </div>

                        <h4 className="text-base sm:text-lg font-bold text-brand-dark">
                          {car.title[lang]}
                        </h4>

                        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-semibold">
                          <span className="text-brand-orange">
                            {t("الأوفر:", "Equity:")}{" "}
                            {formatCurrency(car.financing.sellerCompensation, lang)}
                          </span>
                          <span className="text-brand-dark/70">
                            {t("القسط:", "Monthly:")}{" "}
                            {formatCurrency(car.financing.monthlyInstallment, lang)}
                          </span>
                          <span className="text-brand-dark/50">
                            {formatNumber(car.financing.remainingInstallments, lang)}{" "}
                            {t("شهر متبقي", "months")}
                          </span>
                        </div>

                        {car.paymentRejectionReason && car.paymentStatus === "rejected" && (
                          <p className="mt-2 text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-1.5">
                            <span className="font-bold">{t("سبب رفض الدفع:", "Payment Rejection Reason:")}</span>{" "}
                            {car.paymentRejectionReason}
                          </p>
                        )}

                        {car.verificationNote && (
                          <p className="mt-2 text-[11px] text-brand-dark/70 bg-brand-light/70 border border-brand-border/60 rounded-xl px-3 py-1.5">
                            <span className="font-bold">{t("ملاحظة المراجعة:", "Review Note:")}</span>{" "}
                            {car.verificationNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-brand-border">
                      {needsPayment && (
                        <Link
                          href={`/dashboard/listings/${car.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-orange px-4 py-2 text-xs font-bold text-white hover:bg-[#E5300E] transition"
                        >
                          <span>
                            {car.paymentStatus === "rejected"
                              ? t("إعادة إرسال الدفع", "Resubmit Payment")
                              : t("إرسال بيانات الدفع", "Submit Payment")}
                          </span>
                        </Link>
                      )}
                      <Link
                        href={`/dashboard/listings/${car.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-dark px-4 py-2 text-xs font-bold text-white hover:bg-brand-blue transition"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t("فتح الإعلان", "Open Listing")}</span>
                      </Link>
                      {isApproved && (
                        <Link
                          href={`/cars/${car.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-light px-3.5 py-2 text-xs font-bold text-brand-dark hover:bg-white transition"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-brand-blue" />
                          <span>{t("عرض في السوق", "View in Marketplace")}</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
