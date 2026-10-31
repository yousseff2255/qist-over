"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { CheckCircle2, FileText, Info } from "lucide-react";

export function TransferRequirements() {
  const { t } = useLanguage();

  const requirements = [
    {
      title: t("بطاقة رقم قومي سارية", "Valid National ID"),
      desc: t(
        "صورة بطاقة الرقم القومي للمشتري (والضامن إن وُجد) سارية الصلاحية.",
        "Copy of valid National ID for the buyer (and guarantor if required)."
      ),
    },
    {
      title: t("إثبات دخل / كشف حساب بنكي", "Proof of Income / Bank Statement"),
      desc: t(
        "مفردات مرتب حديثة معتمدة أو كشف حساب بنكي لآخر 6 أشهر يوضح حركة الدخل.",
        "Certified HR salary letter or last 6 months' official bank statement."
      ),
    },
    {
      title: t("إيصال مرافق حديث", "Recent Utility Bill"),
      desc: t(
        "إيصال كهرباء، غاز، أو مياه حديث يطابق عنوان السكن الحالي.",
        "Recent electricity, gas, or water bill matching current residence."
      ),
    },
    {
      title: t("رخصة قيادة سارية", "Valid Driver's License"),
      desc: t(
        "رخصة قيادة خاصة أو مهنية سارية الصلاحية باسم المشتري.",
        "Valid private or professional driver's license in the buyer's name."
      ),
    },
    {
      title: t("سجل ائتماني سليم (I-Score)", "Clear Credit Score (I-Score)"),
      desc: t(
        "عدم وجود تعثرات أو قضايا مصرفية قائمة لدى البنك المركزي المصري.",
        "No historical default or pending financial legal disputes."
      ),
    },
  ];

  return (
    <div className="rounded-3xl border border-brand-border bg-white p-6 sm:p-8 shadow-xs">
      <div className="flex items-center gap-2 pb-4 border-b border-brand-border">
        <FileText className="h-5 w-5 text-brand-blue" />
        <h3 className="text-lg font-bold text-brand-dark">
          {t(
            "المستندات المطلوبة من المشتري لنقل التمويل",
            "Buyer Documents Required for Loan Transfer"
          )}
        </h3>
      </div>

      <div className="mt-6 space-y-4">
        {requirements.map((req, idx) => (
          <div key={idx} className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-status-success flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-brand-dark">{req.title}</h4>
              <p className="text-xs text-brand-dark/70 mt-0.5 leading-relaxed">
                {req.desc}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl bg-brand-light p-4 flex items-start gap-3 text-xs text-brand-dark/80 border border-brand-border/60">
        <Info className="h-4 w-4 text-brand-blue flex-shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {t(
            "ملاحظة: تختلف الشروط الدقيقة والمصاريف الإدارية لنقل المديونية من بنك لآخر بحسب اللائحة الائتمانية لكل جهة.",
            "Note: Administrative transfer fees and specific prerequisites may slightly vary across banks and lenders."
          )}
        </p>
      </div>
    </div>
  );
}
