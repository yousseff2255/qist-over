"use client";

import React from "react";
import { CarListing } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { formatNumber } from "@/lib/utils";
import {
  Calendar,
  Gauge,
  Cog,
  Fuel,
  Palette,
  MapPin,
  Building2,
  FileCheck,
} from "lucide-react";

interface CarSpecsTableProps {
  car: CarListing;
}

export function CarSpecsTable({ car }: CarSpecsTableProps) {
  const { lang, t } = useLanguage();

  const specs = [
    {
      icon: Calendar,
      label: t("سنة الصنع", "Model Year"),
      value: car.year.toString(),
    },
    {
      icon: Gauge,
      label: t("الكيلومترات", "Mileage"),
      value: `${formatNumber(car.mileageKm, lang)} ${t("كم", "km")}`,
    },
    {
      icon: Cog,
      label: t("ناقل الحركة", "Transmission"),
      value:
        car.transmission === "automatic"
          ? t("أوتوماتيك", "Automatic")
          : t("مانيوال", "Manual"),
    },
    {
      icon: Fuel,
      label: t("نوع الوقود", "Fuel Type"),
      value:
        car.fuelType === "petrol"
          ? t("بنزين", "Petrol")
          : car.fuelType === "hybrid"
          ? t("هايبرد / هجين", "Hybrid")
          : car.fuelType === "electric"
          ? t("كهرباء", "Electric")
          : t("ديزل", "Diesel"),
    },
    {
      icon: Palette,
      label: t("اللون الخارجي", "Color"),
      value: car.color,
    },
    {
      icon: MapPin,
      label: t("الموقع / المدينة", "Location"),
      value: car.city[lang],
    },
    {
      icon: Building2,
      label: t("جهة التمويل", "Financing Entity"),
      value: car.financing.financingCompany,
    },
    {
      icon: FileCheck,
      label: t("حالة الفحص", "Inspection Status"),
      value: t("صيانة دورية بالتوكيل", "Dealer Maintained"),
    },
  ];

  return (
    <div className="rounded-3xl border border-brand-border bg-white p-6 sm:p-8 shadow-xs">
      <h3 className="text-lg font-bold text-brand-dark pb-4 border-b border-brand-border">
        {t("مواصفات وحالة السيارة", "Vehicle Specifications & Condition")}
      </h3>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {specs.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className="flex flex-col rounded-2xl bg-brand-light/60 border border-brand-border/60 p-4"
            >
              <div className="flex items-center gap-2 text-brand-blue mb-1">
                <Icon className="h-4 w-4" />
                <span className="text-[11px] font-medium text-brand-dark/60">
                  {item.label}
                </span>
              </div>
              <span className="text-sm font-bold text-brand-dark mt-1">
                {item.value}
              </span>
            </div>
          );
        })}
      </div>

      {/* Description / Seller notes */}
      {car.description && (
        <div className="mt-6 pt-6 border-t border-brand-border">
          <h4 className="text-xs font-bold text-brand-dark uppercase tracking-wider mb-2">
            {t("وصف البائع وتفاصيل السيارة", "Seller Description & Details")}
          </h4>
          <p className="text-xs sm:text-sm text-brand-dark/80 leading-relaxed bg-brand-light/30 rounded-2xl p-4 border border-brand-border/40">
            {car.description[lang]}
          </p>
        </div>
      )}
    </div>
  );
}
