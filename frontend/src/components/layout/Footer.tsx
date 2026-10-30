"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { Logo } from "@/components/shared/Logo";
import { LEGAL_DISCLAIMER } from "@/lib/constants";
import { ShieldCheck, Info, Car, FileText } from "lucide-react";

export function Footer() {
  const { lang, t } = useLanguage();

  return (
    <footer className="border-t border-brand-border bg-brand-dark text-white">
      {/* Upper disclaimer strip */}
      <div className="bg-brand-dark/90 border-b border-white/10 py-3 text-xs text-white/80">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
          <Info className="h-4 w-4 flex-shrink-0 text-brand-orange" />
          <p className="leading-relaxed">{LEGAL_DISCLAIMER[lang]}</p>
        </div>
      </div>

      {/* Main footer content */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Brand info */}
          <div className="md:col-span-2 space-y-4">
            <Logo variant="light" size="lg" />
            <p className="max-w-md text-sm text-white/70 leading-relaxed">
              {t(
                "منصة متخصصة تربط أصحاب السيارات الممولة بالراغبين في إكمال الأقساط وتعويض البائع، لعملية نقل واضحة وشفافة وتحت إشراف جهات التمويل.",
                "A specialized marketplace connecting financed car owners with buyers ready to compensate the seller and takeover remaining installments, under authorized financing guidelines."
              )}
            </p>
            <div className="flex items-center gap-2 text-xs text-brand-orange font-medium">
              <ShieldCheck className="h-4 w-4" />
              <span>
                {t(
                  "معاملات آمنة تحت موافقة جهة التمويل الرسمية",
                  "Authorized processes subject to financing entity approval"
                )}
              </span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white tracking-wide uppercase">
              {t("روابط سريعة", "Quick Links")}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li>
                <Link href="/cars" className="hover:text-white transition-colors">
                  {t("تصفح كل السيارات", "Browse All Cars")}
                </Link>
              </li>
              <li>
                <Link href="/sell" className="hover:text-white transition-colors">
                  {t("اعرض سيارتك للبيع", "List Your Car")}
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition-colors">
                  {t("لوحة تحكم المستخدم", "User Dashboard")}
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition-colors">
                  {t("لوحة الإدارة", "Admin Portal")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Guidelines & Support */}
          <div>
            <h4 className="text-sm font-semibold text-white tracking-wide uppercase">
              {t("الشفافية والتمويل", "Financing & Terms")}
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li className="flex items-center gap-2">
                <Car className="h-4 w-4 text-brand-blue" />
                <span>{t("حساب الأوفر بدقة", "Accurate Equity Calculation")}</span>
              </li>
              <li className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-blue" />
                <span>{t("شروط جهات التمويل", "Financing Entity Rules")}</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-brand-blue" />
                <span>{t("التحقق من البيانات", "Data Verification")}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="mt-12 border-t border-white/10 pt-6 text-center text-xs text-white/50 flex flex-col sm:flex-row justify-between items-center gap-2">
          <p>© 2026 قسط أوفر (Qest Awfar). {t("جميع الحقوق محفوظة.", "All rights reserved.")}</p>
          <p className="text-[11px] text-white/40">
            {t("النسخة التجريبية — Frontend Demo v0.1", "Frontend Demo Prototype v0.1")}
          </p>
        </div>
      </div>
    </footer>
  );
}
