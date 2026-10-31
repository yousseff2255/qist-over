"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { Car, Clock } from "lucide-react";

export default function CarsPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-brand-border bg-brand-light p-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue">
          <Car className="h-8 w-8" />
        </div>
        <h1 className="mt-6 text-2xl font-bold text-brand-dark sm:text-3xl">
          {t("سوق السيارات الممولة", "Financed Cars Marketplace")}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-brand-dark/70 leading-relaxed">
          {t(
            "هذه الصفحة جاهزة للمرحلة الثالثة (Milestone 3)، حيث سنقوم بعرض بطاقات السيارات التفاعلية وفلاتر البحث بالأقساط والأوفر.",
            "This section will be fully implemented in Milestone 3 with interactive car listing cards, equity filters, and installment search."
          )}
        </p>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-brand-orange/30 bg-orange-50 px-4 py-1.5 text-xs font-semibold text-brand-orange">
          <Clock className="h-3.5 w-3.5" />
          <span>{t("قيد الإعداد — المرحلة 3", "Scheduled for Milestone 3")}</span>
        </div>
        <div className="mt-8">
          <Link
            href="/"
            className="inline-flex rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-dark/90"
          >
            {t("العودة للرئيسية", "Back to Home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

