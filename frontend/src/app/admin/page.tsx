"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { getListingStatusMeta } from "@/lib/status";
import { CarListing, ListingStatus } from "@/types";
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Eye,
  LogOut,
  RefreshCw,
  Phone,
  Mail,
  AlertCircle,
  Loader2,
  UserCheck,
  ImageOff,
  Trash2,
  CreditCard,
  Car,
  Receipt,
} from "lucide-react";
import {
  fetchAdminListings,
  fetchAdminStats,
  fetchAdminPayments,
  approveListing,
  rejectListing,
  removeApprovedListing,
  confirmListingPayment,
  rejectListingPayment,
  AdminStatsResponse,
  AdminPaymentQueueItem,
} from "@/features/admin/services/adminService";
import { useAdminAuth } from "@/features/admin/hooks/useAdminAuth";
import { AccessDeniedCard } from "@/features/admin/components/AdminLoginForm";

type AdminCarItem = CarListing & {
  sellerPhone?: string | null;
  sellerEmail?: string | null;
};

type ModerationAction = "approve" | "reject" | "remove";

export default function AdminPage() {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const {
    user,
    token,
    isAdmin,
    isLoading: isAuthLoading,
    logout,
  } = useAdminAuth();

  const [activeTab, setActiveTab] = useState<"listings" | "payments">("payments");

  const [queue, setQueue] = useState<AdminCarItem[]>([]);
  const [payments, setPayments] = useState<AdminPaymentQueueItem[]>([]);
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [isQueueLoading, setIsQueueLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isForbiddenError, setIsForbiddenError] = useState<boolean>(false);

  const [statusFilter, setStatusFilter] = useState<"all" | ListingStatus>("all");
  const [paymentFilter, setPaymentFilter] = useState<
    "all" | "pending_verification" | "paid" | "rejected"
  >("pending_verification");

  const [selectedCar, setSelectedCar] = useState<AdminCarItem | null>(null);
  const [reviewAction, setReviewAction] = useState<ModerationAction | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [rejectingPayment, setRejectingPayment] =
    useState<AdminPaymentQueueItem | null>(null);
  const [paymentRejectReason, setPaymentRejectReason] = useState("");

  const [successToast, setSuccessToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3500);
  };

  useEffect(() => {
    if (!isAuthLoading && !user) {
      router.replace("/login?redirect=/admin");
    }
  }, [isAuthLoading, user, router]);

  const loadAdminData = useCallback(
    async (activeToken?: string) => {
      const currentToken = activeToken || token;
      if (!currentToken) {
        setQueue([]);
        setPayments([]);
        setStats(null);
        return;
      }

      setIsQueueLoading(true);
      setApiError(null);
      setIsForbiddenError(false);

      try {
        const [listingsRes, statsRes, paymentsRes] = await Promise.all([
          fetchAdminListings(currentToken, "all", 1, 100),
          fetchAdminStats(currentToken),
          fetchAdminPayments(currentToken, "all", 1, 100).catch(() => ({
            items: [],
            total: 0,
            page: 1,
            per_page: 100,
            total_pages: 0,
          })),
        ]);
        setQueue(listingsRes.cars);
        setStats(statsRes);
        setPayments(paymentsRes.items || []);
      } catch (err: any) {
        console.warn("Failed to fetch admin data from backend:", err);
        if (
          err.status === 403 ||
          err.message?.includes("403") ||
          err.message?.includes("Forbidden")
        ) {
          setIsForbiddenError(true);
        } else if (err.status === 401 || err.message?.includes("401")) {
          setApiError(
            t(
              "انتهت صلاحية جلسة المشرف. يرجى تسجيل الدخول مجدداً.",
              "Admin session expired. Please sign in again."
            )
          );
        } else {
          setApiError(
            err.message ||
              t(
                "تعذر تحميل الإعلانات من الخادم. يرجى التأكد من تشغيل الخادم وصلاحيات الحساب.",
                "Could not fetch listings. Please ensure backend is running with admin permissions."
              )
          );
        }
        setQueue([]);
      } finally {
        setIsQueueLoading(false);
      }
    },
    [token, t]
  );

  useEffect(() => {
    if (user && token && isAdmin) {
      loadAdminData(token);
    } else {
      setQueue([]);
      setPayments([]);
    }
  }, [user, token, isAdmin, loadAdminData]);

  const totalListings = stats?.total ?? queue.length;
  const pendingPaymentCount =
    stats?.pending_payment ??
    queue.filter((c) => c.status === "pending_payment").length;
  const pendingCount =
    stats?.pending_review ??
    queue.filter((c) => c.status === "pending_review").length;
  const approvedCount =
    stats?.approved ?? queue.filter((c) => c.status === "approved").length;
  const rejectedCount =
    stats?.rejected ?? queue.filter((c) => c.status === "rejected").length;
  const soldCount =
    stats?.sold ?? queue.filter((c) => c.status === "sold").length;
  const totalVolume =
    stats?.total_equity_volume ??
    queue.reduce((sum, c) => sum + (c.financing?.sellerCompensation || 0), 0);

  const pendingPaymentsCount = payments.filter(
    (p) => p.payment.status === "pending_verification"
  ).length;

  const filteredQueue = queue.filter((c) => {
    if (statusFilter === "all") return true;
    return c.status === statusFilter;
  });

  const filteredPayments = payments.filter((p) => {
    if (paymentFilter === "all") return true;
    return p.payment.status === paymentFilter;
  });

  const handleConfirmListingAction = async () => {
    if (!selectedCar || !reviewAction || actionLoading) return;
    if (!token) {
      alert(t("جلسة المشرف غير نشطة.", "Admin session missing."));
      return;
    }

    if ((reviewAction === "reject" || reviewAction === "remove") && !adminNote.trim()) {
      alert(
        reviewAction === "reject"
          ? t("يرجى كتابة سبب الرفض.", "Please enter a rejection reason.")
          : t("يرجى كتابة سبب الإزالة من السوق.", "Please enter a removal reason.")
      );
      return;
    }

    setActionLoading(true);
    try {
      if (reviewAction === "approve") {
        await approveListing(token, selectedCar.id, adminNote.trim() || undefined);
      } else if (reviewAction === "reject") {
        await rejectListing(token, selectedCar.id, adminNote.trim());
      } else if (reviewAction === "remove") {
        await removeApprovedListing(token, selectedCar.id, adminNote.trim());
      }

      setSelectedCar(null);
      setReviewAction(null);
      setAdminNote("");

      const msg =
        reviewAction === "approve"
          ? t("تم اعتماد ونشر الإعلان بنجاح!", "Listing approved and published!")
          : reviewAction === "reject"
          ? t("تم رفض الإعلان.", "Listing rejected.")
          : t("تمت إزالة الإعلان من السوق العام.", "Listing removed from marketplace.");

      showToast(msg);
      await loadAdminData(token);
    } catch (err: any) {
      alert(
        err.message ||
          t(
            "فشلت العملية. يرجى التحقق من حالة الإعلان والدفع.",
            "Action failed. Check listing and payment status."
          )
      );
      await loadAdminData(token);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmPayment = async (item: AdminPaymentQueueItem) => {
    if (!token || actionLoading) return;
    setActionLoading(true);
    try {
      await confirmListingPayment(token, item.payment.listing_id);
      showToast(
        t(
          "تم تأكيد الدفع ونقل الإعلان إلى قائمة المراجعة!",
          "Payment confirmed! Listing moved to review queue."
        )
      );
      await loadAdminData(token);
    } catch (err: any) {
      alert(err.message || t("فشل تأكيد الدفع.", "Failed to confirm payment."));
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectPaymentSubmit = async () => {
    if (!token || !rejectingPayment || actionLoading) return;
    if (!paymentRejectReason.trim()) {
      alert(t("يرجى كتابة سبب رفض الدفع.", "Please enter payment rejection reason."));
      return;
    }
    setActionLoading(true);
    try {
      await rejectListingPayment(
        token,
        rejectingPayment.payment.listing_id,
        paymentRejectReason.trim()
      );
      setRejectingPayment(null);
      setPaymentRejectReason("");
      showToast(
        t(
          "تم رفض الدفع وإبلاغ البائع بالسبب.",
          "Payment rejected and seller notified."
        )
      );
      await loadAdminData(token);
    } catch (err: any) {
      alert(err.message || t("فشل رفض الدفع.", "Failed to reject payment."));
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  if (isAuthLoading || !user) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-brand-light border border-brand-border flex items-center justify-center text-brand-blue shadow-sm">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
          <h2 className="text-base font-bold text-brand-dark">
            {!user && !isAuthLoading
              ? t("جارٍ التوجيه إلى صفحة تسجيل الدخول...", "Redirecting to sign in...")
              : t("جارٍ التحقق من هوية المشرف والصلاحيات...", "Verifying admin credentials...")}
          </h2>
        </div>
      </div>
    );
  }

  if (!isAdmin || isForbiddenError) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] py-12 sm:py-20 px-4">
        <AccessDeniedCard userEmail={user.email} onLogout={handleLogout} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {successToast && (
          <div className="fixed top-24 start-1/2 -translate-x-1/2 z-50 rounded-2xl bg-brand-dark px-6 py-3 text-xs font-bold text-white shadow-xl flex items-center gap-2 border border-white/20 animate-fade-in">
            <CheckCircle2 className="h-4 w-4 text-status-success" />
            <span>{successToast}</span>
          </div>
        )}

        {/* Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-8 border-b border-brand-border gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark/10 px-3 py-1 text-xs font-bold text-brand-dark mb-2">
              <ShieldAlert className="h-3.5 w-3.5 text-brand-blue" />
              <span>{t("لوحة الإدارة والتحقق المالي", "Admin & Payment Verification Portal")}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight">
              {t("إدارة المدفوعات ومراجعة الإعلانات", "InstaPay Payments & Listing Moderation")}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-brand-dark/70">
              {t(
                "تحقق من تحويلات InstaPay أولاً، ثم راجع بيانات التمويل واعتمد الإعلانات للنشر.",
                "Verify InstaPay transfers first, then inspect loan paperwork and approve listings."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-2xl bg-white border border-brand-border/80 px-3.5 py-2 text-xs shadow-xs">
              <div className="w-7 h-7 rounded-lg bg-green-50 border border-green-200 text-green-700 flex items-center justify-center">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="flex flex-col text-start">
                <span className="text-[10px] font-bold text-green-700 uppercase leading-none">
                  {t("مشرف معتمد", "Authorized Admin")}
                </span>
                <span className="text-xs font-medium text-brand-dark/80 font-mono truncate max-w-[180px]">
                  {user.email}
                </span>
              </div>
              <button
                onClick={handleLogout}
                title={t("تسجيل الخروج", "Sign Out")}
                className="ms-2 inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-800 hover:bg-red-50 p-1.5 rounded-lg transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{t("خروج", "Logout")}</span>
              </button>
            </div>

            <button
              onClick={() => loadAdminData()}
              disabled={isQueueLoading}
              className="p-2.5 rounded-xl border border-brand-border bg-white text-brand-dark hover:bg-brand-light transition shadow-2xs disabled:opacity-50 cursor-pointer"
              title={t("تحديث", "Refresh")}
            >
              <RefreshCw className={`h-4 w-4 ${isQueueLoading ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/cars"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue hover:underline ms-1"
            >
              <Eye className="h-4 w-4" />
              <span>{t("معاينة السوق", "View Marketplace")}</span>
            </Link>
          </div>
        </div>

        {apiError && (
          <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0 text-amber-600" />
              <span>{apiError}</span>
            </div>
            <button
              onClick={() => loadAdminData()}
              className="font-bold underline text-brand-blue cursor-pointer"
            >
              {t("إعادة المحاولة", "Retry")}
            </button>
          </div>
        )}

        {/* KPIs */}
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
            <span className="text-xs font-bold text-brand-blue block">
              {t("مدفوعات بانتظار التحقق", "Payments to Verify")}
            </span>
            <div className="text-2xl font-extrabold text-brand-blue mt-1">
              {pendingPaymentsCount}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
            <span className="text-xs font-bold text-amber-800 block">
              {t("إعلانات قيد المراجعة", "Pending Review")}
            </span>
            <div className="text-2xl font-extrabold text-brand-orange mt-1">
              {pendingCount}
            </div>
          </div>

          <div className="rounded-2xl border border-green-200 bg-green-50/50 p-4 shadow-xs">
            <span className="text-xs font-bold text-green-800 block">
              {t("إعلانات معتمدة", "Approved")}
            </span>
            <div className="text-2xl font-extrabold text-status-success mt-1">
              {approvedCount}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-xs">
            <span className="text-xs font-bold text-brand-dark/60 block">
              {t("إجمالي الإعلانات", "Total Listings")}
            </span>
            <div className="text-2xl font-extrabold text-brand-dark mt-1">
              {totalListings}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-xs col-span-2 lg:col-span-1">
            <span className="text-xs font-bold text-brand-dark/60 block">
              {t("حجم الأوفر", "Equity Volume")}
            </span>
            <div className="text-lg font-extrabold text-brand-dark mt-1 truncate">
              {formatCurrency(totalVolume, lang)}
            </div>
          </div>
        </div>

        {/* Main Section Switcher */}
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setActiveTab("payments")}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-bold transition-all cursor-pointer ${
              activeTab === "payments"
                ? "bg-brand-blue text-white shadow-md"
                : "bg-white border border-brand-border text-brand-dark hover:bg-brand-light"
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>{t("التحقق من مدفوعات InstaPay", "InstaPay Payment Verification")}</span>
            {pendingPaymentsCount > 0 && (
              <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-extrabold text-white">
                {pendingPaymentsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("listings")}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-bold transition-all cursor-pointer ${
              activeTab === "listings"
                ? "bg-brand-dark text-white shadow-md"
                : "bg-white border border-brand-border text-brand-dark hover:bg-brand-light"
            }`}
          >
            <Car className="h-4 w-4" />
            <span>{t("مراجعة واعتماد الإعلانات", "Listings Moderation Queue")}</span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                {pendingCount}
              </span>
            )}
          </button>
        </div>

        {/* SECTION 1: INSTAPAY PAYMENT VERIFICATION */}
        {activeTab === "payments" && (
          <div className="mt-8">
            <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-brand-border">
              {[
                {
                  key: "pending_verification",
                  label: t("بانتظار التحقق", "Pending Verification"),
                },
                { key: "paid", label: t("مؤكد", "Confirmed (Paid)") },
                { key: "rejected", label: t("مرفوض", "Rejected") },
                { key: "all", label: t("الكل", "All") },
              ].map((tab) => {
                const active = paymentFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() =>
                      setPaymentFilter(
                        tab.key as "all" | "pending_verification" | "paid" | "rejected"
                      )
                    }
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-brand-blue text-white shadow-xs"
                        : "bg-white border border-brand-border text-brand-dark/70 hover:bg-brand-light"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {filteredPayments.length === 0 ? (
              <div className="mt-8 rounded-3xl border border-dashed border-brand-border bg-white p-12 text-center">
                <Receipt className="mx-auto h-12 w-12 text-brand-dark/20" />
                <h3 className="mt-4 text-base font-bold text-brand-dark">
                  {t("لا توجد مدفوعات في هذا التصنيف", "No payments in this queue")}
                </h3>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filteredPayments.map((item) => {
                  const p = item.payment;
                  const isPendingVerify = p.status === "pending_verification";
                  const carTitle =
                    (lang === "ar" ? item.listing_title_ar : item.listing_title_en) ||
                    `${item.brand} ${item.model} ${item.year}`;

                  return (
                    <div
                      key={p.id}
                      className={`rounded-3xl border bg-white p-5 sm:p-6 shadow-xs ${
                        isPendingVerify
                          ? "border-brand-blue/40 ring-2 ring-brand-blue/10"
                          : "border-brand-border"
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                        <div className="space-y-3 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                p.status === "paid"
                                  ? "bg-green-100 text-status-success"
                                  : p.status === "rejected"
                                  ? "bg-red-100 text-status-error"
                                  : "bg-blue-100 text-brand-blue"
                              }`}
                            >
                              {p.status === "paid"
                                ? t("تم تأكيد الدفع", "Paid")
                                : p.status === "rejected"
                                ? t("دفع مرفوض", "Rejected")
                                : t("بانتظار التحقق", "Pending Verification")}
                            </span>
                            <span className="text-xs font-mono text-brand-dark/50">
                              #{p.listing_id.slice(0, 8)}
                            </span>
                          </div>

                          <h4 className="text-base sm:text-lg font-bold text-brand-dark">
                            {carTitle}
                          </h4>

                          {/* Payment & Sender Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-2xl bg-brand-light/60 border border-brand-border/60 p-4 text-xs">
                            <div>
                              <span className="text-brand-dark/50 block text-[11px]">
                                {t("اسم المحوِّل:", "Sender Name:")}
                              </span>
                              <span className="font-bold text-brand-dark">{p.sender_name}</span>
                            </div>
                            <div>
                              <span className="text-brand-dark/50 block text-[11px]">
                                {t("معرف InstaPay:", "InstaPay ID:")}
                              </span>
                              <span className="font-mono font-bold text-brand-blue" dir="ltr">
                                {p.sender_instapay_identifier}
                              </span>
                            </div>
                            <div>
                              <span className="text-brand-dark/50 block text-[11px]">
                                {t("رقم المرجع:", "Reference Number:")}
                              </span>
                              <span className="font-mono font-bold text-brand-dark" dir="ltr">
                                {p.transaction_reference}
                              </span>
                            </div>
                            <div>
                              <span className="text-brand-dark/50 block text-[11px]">
                                {t("المبلغ المدفوع / المطلوب:", "Paid / Fee:")}
                              </span>
                              <span className="font-bold text-brand-orange">
                                {p.amount} / {p.expected_fee} {p.currency}
                              </span>
                            </div>
                            <div>
                              <span className="text-brand-dark/50 block text-[11px]">
                                {t("تاريخ التحويل:", "Transfer Date:")}
                              </span>
                              <span className="font-semibold" dir="ltr">{p.transfer_date}</span>
                            </div>
                            <div>
                              <span className="text-brand-dark/50 block text-[11px]">
                                {t("البائع:", "Seller:")}
                              </span>
                              <span className="font-semibold">
                                {item.seller_name} {item.seller_phone ? `(${item.seller_phone})` : ""}
                              </span>
                            </div>
                          </div>

                          {p.rejection_reason && (
                            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                              <span className="font-bold">{t("سبب الرفض:", "Rejection Reason:")}</span>{" "}
                              {p.rejection_reason}
                            </p>
                          )}
                        </div>

                        {/* Receipt Screenshot + Actions */}
                        <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
                          {p.receipt_url ? (
                            <a
                              href={p.receipt_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block rounded-2xl border border-brand-border overflow-hidden bg-slate-50 hover:opacity-90 transition"
                              title={t("عرض الإيصال بالحجم الكامل", "View full receipt")}
                            >
                              <img
                                src={p.receipt_url}
                                alt="Payment receipt"
                                className="h-32 w-48 object-cover"
                              />
                            </a>
                          ) : (
                            <div className="h-24 w-48 rounded-2xl border border-dashed border-brand-border bg-slate-50 flex items-center justify-center text-[11px] text-brand-dark/45">
                              {t("لم يُرفق إيصال", "No receipt attached")}
                            </div>
                          )}

                          {isPendingVerify && (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => handleConfirmPayment(item)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-status-success px-4 py-2 text-xs font-bold text-white hover:bg-green-700 transition cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{t("تأكيد الدفع", "Confirm Payment")}</span>
                              </button>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => setRejectingPayment(item)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 text-status-error px-3.5 py-2 text-xs font-semibold hover:bg-red-50 transition cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>{t("رفض الدفع", "Reject Payment")}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SECTION 2: LISTINGS MODERATION */}
        {activeTab === "listings" && (
          <>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-brand-border">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: "all", label: t("الكل", "All"), count: totalListings },
                  {
                    key: "pending_payment",
                    label: t("في انتظار الدفع", "Awaiting payment"),
                    count: pendingPaymentCount,
                  },
                  {
                    key: "pending_review",
                    label: t("قيد المراجعة", "Pending review"),
                    count: pendingCount,
                  },
                  { key: "approved", label: t("معتمد", "Approved"), count: approvedCount },
                  { key: "rejected", label: t("مرفوض", "Rejected"), count: rejectedCount },
                  { key: "sold", label: t("مباع", "Sold"), count: soldCount },
                ].map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      onClick={() => setStatusFilter(tab.key as "all" | ListingStatus)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-brand-dark text-white shadow-xs"
                          : "bg-white border border-brand-border text-brand-dark/70 hover:bg-brand-light"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-brand-dark/10 text-brand-dark"
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="text-xs text-brand-dark/50">
                {t("عرض", "Showing")}{" "}
                <span className="font-bold text-brand-dark">{filteredQueue.length}</span>{" "}
                {t("إعلان", "listing(s)")}
              </span>
            </div>

            {filteredQueue.length === 0 ? (
              <div className="mt-12 rounded-3xl border border-dashed border-brand-border bg-white p-12 text-center">
                {isQueueLoading ? (
                  <div className="flex flex-col items-center justify-center gap-3">
                    <Loader2 className="w-8 h-8 text-brand-blue animate-spin" />
                    <p className="text-sm font-semibold text-brand-dark">
                      {t("جارٍ تحميل الإعلانات من الخادم...", "Loading listings from backend...")}
                    </p>
                  </div>
                ) : (
                  <>
                    <ShieldCheck className="mx-auto h-12 w-12 text-brand-dark/20" />
                    <h3 className="mt-4 text-base font-bold text-brand-dark">
                      {t("لا توجد إعلانات في هذا التصنيف حالياً", "No listings in this category")}
                    </h3>
                  </>
                )}
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {filteredQueue.map((car) => {
                  const isPendingReview = car.status === "pending_review";
                  const isPaymentPaid = car.paymentStatus === "paid";
                  const isApproved = car.status === "approved";
                  const statusMeta = getListingStatusMeta(car.status);
                  const primaryImage =
                    car.images && car.images.length > 0 ? car.images[0] : null;

                  return (
                    <div
                      key={car.id}
                      className={`rounded-3xl border bg-white p-5 sm:p-6 shadow-xs transition-all ${
                        isPendingReview && isPaymentPaid
                          ? "border-brand-orange/40 ring-2 ring-brand-orange/10"
                          : "border-brand-border hover:border-brand-dark/20"
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                        <div className="flex items-start sm:items-center gap-4">
                          <div className="h-20 w-28 sm:h-24 sm:w-36 rounded-2xl overflow-hidden border border-brand-border flex-shrink-0 bg-slate-100 flex items-center justify-center">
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
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}
                              >
                                {statusMeta.label[lang]}
                              </span>

                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  isPaymentPaid
                                    ? "bg-green-50 text-status-success border border-green-200"
                                    : car.paymentStatus === "pending_verification"
                                    ? "bg-blue-50 text-brand-blue border border-blue-200"
                                    : "bg-slate-100 text-slate-600 border border-slate-200"
                                }`}
                              >
                                {t("الدفع:", "Payment:")}{" "}
                                {car.paymentStatus || "unpaid"}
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

                            {car.verificationNote && (
                              <p className="mt-2 text-[11px] text-brand-dark/70 bg-brand-light/70 rounded-lg px-2.5 py-1 border border-brand-border/60">
                                <span className="font-bold">{t("ملاحظة:", "Note:")}</span>{" "}
                                {car.verificationNote}
                              </p>
                            )}

                            <div className="mt-2.5 flex flex-wrap items-center gap-3 pt-2 border-t border-brand-border/60 text-[11px] text-brand-dark/70">
                              <span className="font-bold text-brand-dark">
                                {t("البائع:", "Seller:")} {car.seller.name}
                              </span>
                              {car.sellerPhone && (
                                <a
                                  href={`tel:${car.sellerPhone}`}
                                  className="inline-flex items-center gap-1 text-brand-blue hover:underline"
                                >
                                  <Phone className="h-3 w-3" />
                                  <span dir="ltr">{car.sellerPhone}</span>
                                </a>
                              )}
                              {car.sellerEmail && (
                                <span className="inline-flex items-center gap-1 text-brand-dark/60">
                                  <Mail className="h-3 w-3" />
                                  <span>{car.sellerEmail}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-brand-border">
                          {isPendingReview && isPaymentPaid && (
                            <>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                  setSelectedCar(car);
                                  setReviewAction("approve");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-status-success px-4 py-2 text-xs font-bold text-white hover:bg-green-700 transition shadow-2xs cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{t("اعتماد ونشر", "Approve")}</span>
                              </button>

                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                  setSelectedCar(car);
                                  setReviewAction("reject");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 text-status-error px-3.5 py-2 text-xs font-semibold hover:bg-red-50 transition cursor-pointer disabled:opacity-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>{t("رفض", "Reject")}</span>
                              </button>
                            </>
                          )}

                          {isApproved && (
                            <>
                              <button
                                type="button"
                                disabled={actionLoading}
                                onClick={() => {
                                  setSelectedCar(car);
                                  setReviewAction("remove");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 text-status-error px-3.5 py-2 text-xs font-bold hover:bg-red-100 transition cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>{t("إزالة من السوق", "Remove from Marketplace")}</span>
                              </button>

                              <Link
                                href={`/cars/${car.id}`}
                                className="p-2 rounded-xl text-brand-dark/60 hover:text-brand-dark hover:bg-brand-light transition"
                                title={t("معاينة الإعلان العام", "View Public Listing")}
                              >
                                <Eye className="h-4 w-4" />
                              </Link>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Reject Payment Modal */}
      {rejectingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-brand-dark">
              {t("رفض تحويل InstaPay", "Reject InstaPay Payment")}
            </h3>
            <p className="mt-1 text-xs text-brand-dark/70">
              {t("رقم المرجع:", "Ref:")} {rejectingPayment.payment.transaction_reference}
            </p>
            <div className="mt-4">
              <label className="block text-xs font-bold text-brand-dark mb-1">
                {t("سبب الرفض *:", "Rejection Reason *:")}
              </label>
              <textarea
                rows={3}
                value={paymentRejectReason}
                onChange={(e) => setPaymentRejectReason(e.target.value)}
                placeholder={t(
                  "مثال: رقم المرجع غير صحيح أو لم يصل المبلغ للحساب.",
                  "e.g. Transaction reference not found or amount mismatch."
                )}
                className="w-full rounded-xl border border-brand-border p-3 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
              />
            </div>
            <div className="mt-5 flex justify-end gap-3 pt-3 border-t border-brand-border">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setRejectingPayment(null);
                  setPaymentRejectReason("");
                }}
                className="rounded-xl border border-brand-border px-4 py-2 text-xs font-semibold text-brand-dark cursor-pointer"
              >
                {t("إلغاء", "Cancel")}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleRejectPaymentSubmit}
                className="rounded-xl bg-status-error px-5 py-2 text-xs font-bold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                {actionLoading ? t("جارٍ التنفيذ...", "Processing...") : t("تأكيد رفض الدفع", "Confirm Rejection")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Listing Review Action Modal */}
      {selectedCar && reviewAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-brand-dark">
              {reviewAction === "approve"
                ? t("اعتماد الإعلان ونشره في السوق", "Approve & Publish Listing")
                : reviewAction === "reject"
                ? t("رفض الإعلان", "Reject Listing")
                : t("إزالة الإعلان المعتمد من السوق", "Remove Approved Listing from Marketplace")}
            </h3>

            <p className="mt-2 text-xs text-brand-dark/70 leading-relaxed">
              {selectedCar.title[lang]} — {selectedCar.financing.financingCompany}
            </p>

            {selectedCar.sellerPhone && (
              <p className="mt-1 text-xs text-brand-blue font-semibold">
                {t("هاتف البائع:", "Seller Phone:")} {selectedCar.sellerPhone}
              </p>
            )}

            <div className="mt-4">
              <label className="block text-xs font-bold text-brand-dark mb-1">
                {reviewAction === "approve"
                  ? t("ملاحظات الاعتماد والتحقق (اختياري):", "Verification Note (Optional):")
                  : reviewAction === "reject"
                  ? t("سبب الرفض *:", "Rejection Reason *:")
                  : t("سبب الإزالة من السوق *:", "Removal Reason *:")}
              </label>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder={
                  reviewAction === "approve"
                    ? t("مثال: تم مراجعة عقد التمويل والتأكد من بيانات السداد.", "e.g. Verified loan statement and payment history.")
                    : reviewAction === "reject"
                    ? t("اذكر سبب الرفض (مثال: عدم مطابقة شروط التمويل)", "Specify rejection reason")
                    : t("اذكر سبب إزالة الإعلان من السوق العام...", "Specify why this listing is being removed...")
                }
                className="w-full rounded-xl border border-brand-border p-3 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-3 border-t border-brand-border">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => {
                  setSelectedCar(null);
                  setReviewAction(null);
                  setAdminNote("");
                }}
                className="rounded-xl border border-brand-border px-4 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-light transition disabled:opacity-50 cursor-pointer"
              >
                {t("إلغاء", "Cancel")}
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={handleConfirmListingAction}
                className={`rounded-xl px-5 py-2 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer ${
                  reviewAction === "approve"
                    ? "bg-status-success hover:bg-green-700"
                    : "bg-status-error hover:bg-red-700"
                }`}
              >
                {actionLoading
                  ? t("جارٍ التنفيذ...", "Processing...")
                  : reviewAction === "approve"
                  ? t("تأكيد الاعتماد", "Confirm Approval")
                  : reviewAction === "reject"
                  ? t("تأكيد الرفض", "Confirm Rejection")
                  : t("تأكيد الإزالة", "Confirm Removal")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
