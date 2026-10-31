"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { CarListing } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { ShieldCheck, Calendar, Gauge, ArrowUpRight } from "lucide-react";

interface CarCardProps {
  car: CarListing;
}

export function CarCard({ car }: CarCardProps) {
  const { lang, t } = useLanguage();

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-white border border-brand-border transition-all duration-300 hover:border-brand-dark/20 hover:shadow-lg">
      {/* Image container */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-brand-light">
        <img
          src={car.images[0]}
          alt={car.title[lang]}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Badges overlay */}
        <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
          {car.financing.isVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-status-success backdrop-blur-sm shadow-xs">
              <ShieldCheck className="h-3 w-3" />
              <span>{t("تمويل موثق", "Verified Loan")}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-dark/70 backdrop-blur-sm shadow-xs">
              <span>{t("بيانات معلنة", "Self-Reported")}</span>
            </span>
          )}

          <span className="rounded-full bg-brand-dark/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {car.year}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        {/* Title & Brand */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-base text-brand-dark line-clamp-1 group-hover:text-brand-blue transition-colors">
              {car.title[lang]}
            </h3>
            <p className="text-xs text-brand-dark/60 mt-0.5">
              {car.city[lang]} • {car.transmission === "automatic" ? t("أوتوماتيك", "Automatic") : t("مانيوال", "Manual")}
            </p>
          </div>

          <Link
            href={`/cars/${car.id}`}
            className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-full bg-brand-light text-brand-dark transition-colors group-hover:bg-brand-blue group-hover:text-white"
            aria-label={car.title[lang]}
          >
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Financing Breakdown (Seller Equity & Monthly Installment) */}
        <div className="mt-4 pt-4 border-t border-brand-border/60 grid grid-cols-2 gap-3 bg-brand-light/40 -mx-5 px-5 py-3">
          <div>
            <span className="block text-[11px] font-medium text-brand-dark/60">
              {t("الأوفر المطلوب (للبائع)", "Seller Equity")}
            </span>
            <span className="text-sm font-bold text-brand-orange">
              {formatCurrency(car.financing.sellerCompensation, lang)}
            </span>
          </div>

          <div>
            <span className="block text-[11px] font-medium text-brand-dark/60">
              {t("القسط الشهري", "Monthly")}
            </span>
            <span className="text-sm font-bold text-brand-dark">
              {formatCurrency(car.financing.monthlyInstallment, lang)}
              <span className="text-[10px] font-normal text-brand-dark/60">
                /{t("شهر", "mo")}
              </span>
            </span>
          </div>
        </div>

        {/* Footer specs: Remaining installments & mileage */}
        <div className="mt-3 flex items-center justify-between text-xs text-brand-dark/70">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-brand-blue" />
            <span>
              {t("متبقي:", "Remaining:")} {formatNumber(car.financing.remainingInstallments, lang)} {t("قسطاً", "mo")}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Gauge className="h-3.5 w-3.5 text-brand-dark/50" />
            <span>{formatNumber(car.mileageKm, lang)} {t("كم", "km")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
