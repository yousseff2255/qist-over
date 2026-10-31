"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { MOCK_CARS } from "@/mocks/cars";
import { MOCK_INQUIRIES } from "@/mocks/inquiries";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { CarListing, Inquiry } from "@/types";
import {
  Car,
  MessageSquare,
  Clock,
  ShieldCheck,
  PlusCircle,
  Eye,
  Trash2,
  CheckCircle,
  Phone,
  MessageCircle,
  TrendingUp,
  AlertCircle,
  Bookmark,
} from "lucide-react";

export default function UserDashboardPage() {
  const { lang, t } = useLanguage();

  const [activeTab, setActiveTab] = useState<"listings" | "inquiries" | "saved">("listings");
  const [userCars, setUserCars] = useState<CarListing[]>(MOCK_CARS.slice(0, 3));
  const [inquiries, setInquiries] = useState<Inquiry[]>(MOCK_INQUIRIES);

  // Quick stats
  const activeCount = userCars.filter((c) => c.status !== "sold").length;
  const totalInquiries = inquiries.length;
  const newInquiries = inquiries.filter((i) => i.status === "new").length;
  const totalEquity = userCars.reduce(
    (sum, c) => sum + c.financing.sellerCompensation,
    0
  );

  const handleMarkAsSold = (id: string) => {
    setUserCars((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, status: c.status === "sold" ? "verified" : "sold" }
          : c
      )
    );
  };

  const handleDeleteListing = (id: string) => {
    setUserCars((prev) => prev.filter((c) => c.id !== id));
  };

  const handleToggleInquiryStatus = (id: string) => {
    setInquiries((prev) =>
      prev.map((i) =>
        i.id === id
          ? { ...i, status: i.status === "new" ? "contacted" : "new" }
          : i
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Dashboard Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-8 border-b border-brand-border gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-brand-dark tracking-tight">
              {t("لوحة تحكم المستخدم", "User Dashboard")}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-brand-dark/70">
              {t(
                "أدر إعلانات سياراتك الممولة، وتابع استفسارات المشترين ومراحل التنازل البنكي.",
                "Manage your financed vehicle listings, track buyer inquiries, and monitor transfer approvals."
              )}
            </p>
          </div>

          <Link
            href="/sell"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
          >
            <PlusCircle className="h-4 w-4" />
            <span>{t("إضافة سيارة جديدة", "Add New Listing")}</span>
          </Link>
        </div>

        {/* 4 Stats Cards */}
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {/* Stat 1 */}
          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-brand-blue mb-2">
              <span className="text-xs font-bold text-brand-dark/60">
                {t("إعلاناتي المعروضة", "Active Listings")}
              </span>
              <Car className="h-5 w-5" />
            </div>
            <div className="text-2xl font-extrabold text-brand-dark">
              {activeCount}
            </div>
            <span className="text-[11px] text-status-success font-medium flex items-center gap-1 mt-1">
              <CheckCircle className="h-3 w-3" />
              <span>{t("منشورة في السوق", "Live in marketplace")}</span>
            </span>
          </div>

          {/* Stat 2 */}
          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-brand-orange mb-2">
              <span className="text-xs font-bold text-brand-dark/60">
                {t("استفسارات المشترين", "Received Inquiries")}
              </span>
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="text-2xl font-extrabold text-brand-dark">
              {totalInquiries}
            </div>
            <span className="text-[11px] text-brand-orange font-medium flex items-center gap-1 mt-1">
              <AlertCircle className="h-3 w-3" />
              <span>
                {newInquiries} {t("طلبات جديدة للمعاينة", "new requests")}
              </span>
            </span>
          </div>

          {/* Stat 3 */}
          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-brand-dark/50 mb-2">
              <span className="text-xs font-bold text-brand-dark/60">
                {t("إجمالي الأوفر المطلوب", "Total Expected Equity")}
              </span>
              <TrendingUp className="h-5 w-5 text-status-success" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-brand-orange truncate">
              {formatCurrency(totalEquity, lang)}
            </div>
            <span className="text-[11px] text-brand-dark/50 mt-1 block">
              {t("مبالغ تعويض مستحقة للبائع", "Total requested compensation")}
            </span>
          </div>

          {/* Stat 4 */}
          <div className="rounded-2xl border border-brand-border bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between text-brand-blue mb-2">
              <span className="text-xs font-bold text-brand-dark/60">
                {t("حالة التوثيق البنكي", "Lender Approval Status")}
              </span>
              <ShieldCheck className="h-5 w-5 text-status-success" />
            </div>
            <div className="text-2xl font-extrabold text-status-success">
              {t("معتمد", "Verified")}
            </div>
            <span className="text-[11px] text-brand-dark/50 mt-1 block">
              {t("عقود مطابقة للوائح البنك", "Compliant loan records")}
            </span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mt-10 flex border-b border-brand-border">
          <button
            onClick={() => setActiveTab("listings")}
            className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "listings"
                ? "border-brand-blue text-brand-blue"
                : "border-transparent text-brand-dark/60 hover:text-brand-dark"
            }`}
          >
            <Car className="h-4 w-4" />
            <span>{t("إعلاناتي المعروضة", "My Listings")} ({userCars.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("inquiries")}
            className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "inquiries"
                ? "border-brand-blue text-brand-blue"
                : "border-transparent text-brand-dark/60 hover:text-brand-dark"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>{t("استفسارات المشترين", "Inquiries Inbox")}</span>
            {newInquiries > 0 && (
              <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-extrabold text-white">
                {newInquiries}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("saved")}
            className={`flex items-center gap-2 border-b-2 px-6 py-3 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "saved"
                ? "border-brand-blue text-brand-blue"
                : "border-transparent text-brand-dark/60 hover:text-brand-dark"
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>{t("السيارات المحفوظة", "Watchlist")}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="mt-8">
          {/* TAB 1: My Listings */}
          {activeTab === "listings" && (
            <div className="space-y-4">
              {userCars.length > 0 ? (
                userCars.map((car) => {
                  const isSold = car.status === "sold";
                  return (
                    <div
                      key={car.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-brand-border bg-white p-5 shadow-xs gap-4 transition-all hover:border-brand-dark/20"
                    >
                      <div className="flex items-center gap-4">
                        <img
                          src={car.images[0]}
                          alt={car.title[lang]}
                          className="h-20 w-28 sm:h-24 sm:w-36 rounded-2xl object-cover border border-brand-border flex-shrink-0"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                isSold
                                  ? "bg-gray-100 text-gray-700"
                                  : "bg-green-50 text-status-success"
                              }`}
                            >
                              {isSold
                                ? t("تم التنازل / بيعت", "Sold / Transferred")
                                : t("معتمد ونشط", "Active & Verified")}
                            </span>
                            <span className="text-xs text-brand-dark/50">
                              {car.city[lang]}
                            </span>
                          </div>

                          <h4 className="text-base font-bold text-brand-dark mt-1">
                            {car.title[lang]}
                          </h4>

                          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-semibold">
                            <span className="text-brand-orange">
                              {t("الأوفر:", "Equity:")}{" "}
                              {formatCurrency(
                                car.financing.sellerCompensation,
                                lang
                              )}
                            </span>
                            <span className="text-brand-dark/70">
                              {t("القسط:", "Monthly:")}{" "}
                              {formatCurrency(
                                car.financing.monthlyInstallment,
                                lang
                              )}
                            </span>
                            <span className="text-brand-dark/50">
                              {formatNumber(
                                car.financing.remainingInstallments,
                                lang
                              )}{" "}
                              {t("قسط متبقي", "months left")}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-brand-border gap-2">
                        <Link
                          href={`/cars/${car.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-light px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-white transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{t("معاينة الإعلان", "View")}</span>
                        </Link>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleMarkAsSold(car.id)}
                            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                              isSold
                                ? "bg-brand-blue text-white"
                                : "bg-gray-100 text-brand-dark hover:bg-gray-200"
                            }`}
                          >
                            {isSold
                              ? t("إعادة تفعيل", "Reactivate")
                              : t("تحديد كـ تم البيع", "Mark as Sold")}
                          </button>

                          <button
                            onClick={() => handleDeleteListing(car.id)}
                            className="p-2 rounded-xl text-brand-dark/40 hover:text-status-error hover:bg-red-50 transition"
                            aria-label="Delete listing"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="rounded-3xl border border-dashed border-brand-border bg-white p-12 text-center">
                  <Car className="h-10 w-10 text-brand-dark/30 mx-auto mb-3" />
                  <h4 className="text-base font-bold text-brand-dark">
                    {t("لا توجد إعلانات معروضة حالياً", "No active car listings")}
                  </h4>
                  <Link
                    href="/sell"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-blue px-5 py-2.5 text-xs font-bold text-white shadow-xs"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>{t("اعرض سيارتك الآن", "List Your Car")}</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Inquiries Inbox */}
          {activeTab === "inquiries" && (
            <div className="space-y-4">
              {inquiries.map((inq) => {
                const isNew = inq.status === "new";
                return (
                  <div
                    key={inq.id}
                    className={`rounded-3xl border bg-white p-5 sm:p-6 shadow-xs transition-all ${
                      isNew
                        ? "border-brand-blue/40 ring-2 ring-brand-blue/5"
                        : "border-brand-border"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-brand-border/60 gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-brand-dark">
                          {inq.buyerName}
                        </span>
                        {isNew && (
                          <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[10px] font-extrabold text-white">
                            {t("طلب جديد", "New")}
                          </span>
                        )}
                        <span className="text-xs text-brand-dark/50">
                          • {inq.createdAt}
                        </span>
                      </div>

                      <span className="text-xs font-semibold text-brand-blue bg-blue-50 px-2.5 py-1 rounded-lg">
                        {inq.carTitle}
                      </span>
                    </div>

                    <p className="mt-3 text-xs sm:text-sm text-brand-dark/80 leading-relaxed bg-brand-light/40 rounded-xl p-3 border border-brand-border/40">
                      "{inq.message}"
                    </p>

                    {/* Contact Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-3">
                        <a
                          href={`tel:${inq.buyerPhone}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-white px-3.5 py-2 text-xs font-semibold text-brand-dark hover:bg-brand-light transition"
                        >
                          <Phone className="h-3.5 w-3.5 text-brand-blue" />
                          <span>{inq.buyerPhone}</span>
                        </a>

                        <a
                          href={`https://wa.me/2${inq.buyerPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-700 transition"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>{t("محادثة واتساب", "WhatsApp")}</span>
                        </a>
                      </div>

                      <button
                        onClick={() => handleToggleInquiryStatus(inq.id)}
                        className="text-xs font-semibold text-brand-dark/60 hover:text-brand-blue transition"
                      >
                        {isNew
                          ? t("تحديد كـ تم التواصل", "Mark as Contacted")
                          : t("تحديد كـ غير مقروء", "Mark as New")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: Saved / Watchlist */}
          {activeTab === "saved" && (
            <div className="rounded-3xl border border-brand-border bg-white p-8 sm:p-12 text-center">
              <Bookmark className="h-10 w-10 text-brand-blue mx-auto mb-3" />
              <h4 className="text-base font-bold text-brand-dark">
                {t("قائمة السيارات المحفوظة", "Your Saved Vehicles")}
              </h4>
              <p className="mt-2 text-xs text-brand-dark/60 max-w-sm mx-auto">
                {t(
                  "احفظ السيارات التي تهمك للرجوع إليها ومقارنة الأوفر والقسط الشهري في أي وقت.",
                  "Bookmark cars you are interested in to compare equity and installments anytime."
                )}
              </p>
              <Link
                href="/cars"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-dark px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-blue transition"
              >
                {t("تصفح سوق السيارات الآن", "Explore Marketplace")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
