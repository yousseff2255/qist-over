"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { PlusCircle, Clock } from "lucide-react";

export default function SellPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-brand-border bg-brand-light p-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-orange/10 text-brand-orange">
          <PlusCircle className="h-8 w-8" />
        </div>
        <h1 className="mt-6 text-2xl font-bold text-brand-dark sm:text-3xl">
          {t("اعرض سيارتك الممولة", "List Your Financed Car")}
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-brand-dark/70 leading-relaxed">
          {t(
            "هنا سيتم بناء نموذج الإدراج متعدد الخطوات في المرحلة الخامسة (Milestone 5) متضمناً تفاصيل السيارة، بيانات التمويل والأقساط، ورفع الصور.",
            "The multi-step listing form with Zod validation, equity breakdown, remaining duration, and photo upload will be implemented in Milestone 5."
          )}
        </p>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-brand-blue/30 bg-blue-50 px-4 py-1.5 text-xs font-semibold text-brand-blue">
          <Clock className="h-3.5 w-3.5" />
          <span>{t("قيد الإعداد — المرحلة 5", "Scheduled for Milestone 5")}</span>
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

