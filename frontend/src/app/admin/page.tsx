"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { MOCK_CARS } from "@/mocks/cars";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { CarListing, ListingStatus } from "@/types";
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Eye,
  Filter,
  Building2,
  Calendar,
  Gauge,
  MapPin,
  TrendingUp,
  FileText,
  Search,
} from "lucide-react";

export default function AdminPage() {
  const { lang, t } = useLanguage();

  const [queue, setQueue] = useState<
    (CarListing & { adminNotes?: string })[]
  >(
    MOCK_CARS.map((c, i) => ({
      ...c,
      status: i === 0 ? "pending" : i === 3 ? "pending" : c.status,
    }))
  );

  const [statusFilter, setStatusFilter] = useState<"all" | ListingStatus>("all");
  const [selectedCar, setSelectedCar] = useState<CarListing | null>(null);
  const [reviewAction, setReviewAction] = useState<"approve" | "reject" | "info" | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Platform Metrics
  const totalListings = queue.length;
  const pendingCount = queue.filter((c) => c.status === "pending").length;
  const verifiedCount = queue.filter((c) => c.status === "verified").length;
  const totalVolume = queue.reduce(
    (sum, c) => sum + c.financing.sellerCompensation,
    0
  );

  const filteredQueue = queue.filter((c) => {
    if (statusFilter === "all") return true;
    return c.status === statusFilter;
  });

  const handleUpdateStatus = (
    carId: string,
    newStatus: ListingStatus,
    note?: string
  ) => {
    setQueue((prev) =>
      prev.map((c) =>
        c.id === carId
          ? {
              ...c,
              status: newStatus,
              financing: {
                ...c.financing,
                isVerified: newStatus === "verified",
              },
              adminNotes: note,
            }
          : c
      )
    );

    setSelectedCar(null);
    setReviewAction(null);
    setAdminNote("");

    const msg =
      newStatus === "verified"
        ? t("تم اعتماد ونشر الإعلان بنجاح!", "Listing verified and approved!")
        : newStatus === "rejected"
        ? t("تم رفض الإعلان وإشعار البائع بالسبب.", "Listing rejected with notice.")
        : t("تم إرسال طلب مستندات إضافية للبائع.", "Requested additional documents from seller.");

    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3000);
  };

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Success Toast */}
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
              <span>{t("لوحة الإدارة والتحقق المالي", "Admin & Loan Verification Portal")}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight">
              {t("إدارة ومراجعة عروض التنازل التمويلي", "Financing Transfer Moderation Queue")}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-brand-dark/70">
              {t(
                "فحص بيانات التمويل البنكي، التحقق من القسط والأوفر، واعتماد الإعلانات للنشر في السوق.",
                "Review bank loan paperwork, verify monthly dues and equity, and approve marketplace listings."
              )}
            </p>
          </div>

          <Link
            href="/cars"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-blue hover:underline"
          >
            <Eye className="h-4 w-4" />
            <span>{t("معاينة السوق كزائر", "View Marketplace as Buyer")}</span>
          </Link>
        </div>

        {/* 4 Admin Platform KPIs */}
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-xs">
            <span className="text-xs font-bold text-brand-dark/60 block">
              {t("إجمالي العروض المقدمة", "Total Submissions")}
            </span>
            <div className="text-2xl font-extrabold text-brand-dark mt-1">
              {totalListings}
            </div>
            <span className="text-[11px] text-brand-dark/50 mt-1 block">
              {t("سيارات ممولة في المنصة", "Financed vehicles on platform")}
            </span>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-xs">
            <span className="text-xs font-bold text-amber-800 block">
              {t("قيد المراجعة والاعتماد", "Pending Review")}
            </span>
            <div className="text-2xl font-extrabold text-brand-orange mt-1">
              {pendingCount}
            </div>
            <span className="text-[11px] text-amber-700/80 mt-1 block">
              {t("تتطلب مراجعة المستندات", "Action required")}
            </span>
          </div>

          <div className="rounded-2xl border border-green-200 bg-green-50/50 p-5 shadow-xs">
            <span className="text-xs font-bold text-green-800 block">
              {t("إعلانات موثقة ونشطة", "Verified & Active")}
            </span>
            <div className="text-2xl font-extrabold text-status-success mt-1">
              {verifiedCount}
            </div>
            <span className="text-[11px] text-green-700/80 mt-1 block">
              {t("جاهزة للتنازل الفوري", "Marketplace approved")}
            </span>
          </div>

          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-xs">
            <span className="text-xs font-bold text-brand-dark/60 block">
              {t("حجم الأوفر المعروض", "Total Equity Volume")}
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-brand-dark mt-1 truncate">
              {formatCurrency(totalVolume, lang)}
            </div>
            <span className="text-[11px] text-brand-blue mt-1 block">
              {t("إجمالي مبالغ تعويض البائعين", "Cumulative seller equity")}
            </span>
          </div>
        </div>

        {/* Filter Navigation Tabs */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-brand-border">
          <div className="flex items-center gap-2">
            {[
              { key: "all", label: t("الكل", "All"), count: totalListings },
              { key: "pending", label: t("قيد المراجعة", "Pending"), count: pendingCount },
              { key: "verified", label: t("المعتمدة", "Verified"), count: verifiedCount },
            ].map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key as any)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                    active
                      ? "bg-brand-dark text-white shadow-xs"
                      : "bg-white border border-brand-border text-brand-dark/70 hover:bg-brand-light"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      active ? "bg-white/20 text-white" : "bg-brand-light text-brand-dark"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-xs text-brand-dark/60 font-semibold">
            {filteredQueue.length} {t("إعلان في القائمة", "listings in queue")}
          </span>
        </div>

        {/* Listings Queue Table */}
        <div className="mt-6 space-y-4">
          {filteredQueue.map((car) => {
            const isPending = car.status === "pending";
            const isVerified = car.status === "verified";
            const isRejected = car.status === "rejected";

            return (
              <div
                key={car.id}
                className={`rounded-3xl border bg-white p-5 sm:p-6 shadow-xs transition-all ${
                  isPending
                    ? "border-brand-orange/40 ring-2 ring-brand-orange/10"
                    : "border-brand-border hover:border-brand-dark/20"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  {/* Car & Financing Info */}
                  <div className="flex items-start sm:items-center gap-4">
                    <img
                      src={car.images[0]}
                      alt={car.title[lang]}
                      className="h-20 w-28 sm:h-24 sm:w-36 rounded-2xl object-cover border border-brand-border flex-shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isPending
                              ? "bg-amber-100 text-amber-800"
                              : isVerified
                              ? "bg-green-100 text-status-success"
                              : "bg-red-100 text-status-error"
                          }`}
                        >
                          {isPending
                            ? t("قيد فحص المستندات", "Pending Verification")
                            : isVerified
                            ? t("معتمد ونشط", "Verified & Active")
                            : t("مرفوض", "Rejected")}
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
                        <span className="text-brand-dark/40">
                          {t("البائع:", "Seller:")} {car.seller.name}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Moderation Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-brand-border">
                    <button
                      onClick={() => {
                        setSelectedCar(car);
                        setReviewAction("approve");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-status-success px-4 py-2 text-xs font-bold text-white hover:bg-green-700 transition shadow-2xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t("اعتماد ونشر", "Approve")}</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedCar(car);
                        setReviewAction("info");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-light px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-white transition"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-brand-blue" />
                      <span>{t("طلب مستندات", "Request Info")}</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedCar(car);
                        setReviewAction("reject");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 text-status-error px-3.5 py-2 text-xs font-semibold hover:bg-red-50 transition"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>{t("رفض", "Reject")}</span>
                    </button>

                    <Link
                      href={`/cars/${car.id}`}
                      className="p-2 rounded-xl text-brand-dark/60 hover:text-brand-dark hover:bg-brand-light transition"
                      title={t("معاينة تفاصيل السيارة", "View Car")}
                    >
                      <Eye className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Review Action Confirmation Modal */}
      {selectedCar && reviewAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-brand-dark">
              {reviewAction === "approve"
                ? t("اعتماد الإعلان ونشره كـ تمويل موثق", "Approve as Verified Listing")
                : reviewAction === "reject"
                ? t("رفض الإعلان", "Reject Listing")
                : t("طلب مستندات إضافية من البائع", "Request Additional Paperwork")}
            </h3>

            <p className="mt-2 text-xs text-brand-dark/70 leading-relaxed">
              {selectedCar.title[lang]} — {selectedCar.financing.financingCompany}
            </p>

            {reviewAction !== "approve" && (
              <div className="mt-4">
                <label className="block text-xs font-bold text-brand-dark mb-1">
                  {t("رسالة أو سبب للبائع:", "Message / Reason for Seller:")}
                </label>
                <textarea
                  rows={3}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder={
                    reviewAction === "info"
                      ? t(
                          "مثال: يرجى إرفاق إيصال سداد آخر قسط أو صورة واضحة من رخصة التسيير.",
                          "e.g. Please provide last installment receipt or clear registration license."
                        )
                      : t(
                          "اذكر سبب الرفض (مثال: عدم مطابقة شروط التمويل)",
                          "Specify rejection reason"
                        )
                  }
                  className="w-full rounded-xl border border-brand-border p-3 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
                />
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3 pt-3 border-t border-brand-border">
              <button
                onClick={() => {
                  setSelectedCar(null);
                  setReviewAction(null);
                  setAdminNote("");
                }}
                className="rounded-xl border border-brand-border px-4 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-light transition"
              >
                {t("إلغاء", "Cancel")}
              </button>

              <button
                onClick={() => {
                  const newStatus =
                    reviewAction === "approve"
                      ? "verified"
                      : reviewAction === "reject"
                      ? "rejected"
                      : "pending";
                  handleUpdateStatus(selectedCar.id, newStatus, adminNote);
                }}
                className={`rounded-xl px-5 py-2 text-xs font-bold text-white transition ${
                  reviewAction === "approve"
                    ? "bg-status-success hover:bg-green-700"
                    : reviewAction === "reject"
                    ? "bg-status-error hover:bg-red-700"
                    : "bg-brand-blue hover:bg-blue-700"
                }`}
              >
                {reviewAction === "approve"
                  ? t("تأكيد الاعتماد", "Confirm Approval")
                  : reviewAction === "reject"
                  ? t("تأكيد الرفض", "Confirm Rejection")
                  : t("إرسال الطلب", "Send Request")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
