"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import {
  Car,
  ShieldCheck,
  CreditCard,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Sparkles,
} from "lucide-react";

export default function HomePage() {
  const { lang, t, dir } = useLanguage();
  const ArrowIcon = dir === "rtl" ? ArrowLeft : ArrowRight;

  return (
    <div className="flex flex-col">
      {/* Hero Foundation Section */}
      <section className="relative overflow-hidden bg-brand-dark py-20 text-white lg:py-28">
        {/* Subtle background glow */}
        <div className="pointer-events-none absolute -top-40 right-10 h-96 w-96 rounded-full bg-brand-blue/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-10 h-72 w-72 rounded-full bg-brand-orange/15 blur-2xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            {/* Foundation Badge */}
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white/90 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-brand-orange" />
              <span>
                {t(
                  "المرحلة الأولى: الأساس وتطبيق الهوية البصرية بنجاح",
                  "Milestone 1: Foundation & Brand Identity Ready"
                )}
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl text-white">
              {t("بيع وشراء السيارات الممولة", "Trade Financed Cars")}{" "}
              <span className="text-brand-orange">
                {t("بكل وضوح وأمان", "With Transparency")}
              </span>
            </h1>

            {/* Subheading */}
            <p className="mt-5 text-base text-white/80 sm:text-lg leading-relaxed">
              {t(
                "استرجع المبالغ التي سددتها (الأوفر) من المشتري، أو اشترِ سيارة حديثة بأقساط ميسرة ومتابعة رسمية مع جهات التمويل المعتمدة.",
                "Recover your paid equity from a new buyer or purchase a newer car by taking over remaining installments, seamlessly under verified financing rules."
              )}
            </p>

            {/* Action Buttons */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/cars"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-blue/30 transition-all hover:bg-blue-600 hover:shadow-xl"
              >
                <span>{t("تصفح سوق السيارات", "Browse Marketplace")}</span>
                <ArrowIcon className="h-4 w-4" />
              </Link>

              <Link
                href="/sell"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/10"
              >
                <span>{t("اعرض سيارتك للبيع", "List Your Car")}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Brand Identity & Design System Showcase (Milestone 1 Verification) */}
      <section className="bg-brand-light py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-brand-dark sm:text-3xl">
              {t("نظام الهوية والتصميم المعتمد", "Verified Brand Design System")}
            </h2>
            <p className="mt-2 text-sm text-brand-dark/70">
              {t(
                "تم استخراج درجات الألوان وقواعد التصميم بدقة من مستند الهوية الرسمية (Brand Deck)",
                "Colors, shapes, and tokens accurately derived from the official Brand Identity Deck"
              )}
            </p>
          </div>

          {/* Color Tokens Grid */}
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-sm text-center">
              <div className="h-16 w-full rounded-xl bg-brand-blue mb-3 shadow-inner" />
              <div className="text-xs font-semibold text-brand-dark">Brand Blue</div>
              <div className="text-[11px] text-brand-dark/60">#325FEB</div>
            </div>

            <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-sm text-center">
              <div className="h-16 w-full rounded-xl bg-brand-dark mb-3 shadow-inner" />
              <div className="text-xs font-semibold text-brand-dark">Dark Blue</div>
              <div className="text-[11px] text-brand-dark/60">#03005B</div>
            </div>

            <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-sm text-center">
              <div className="h-16 w-full rounded-xl bg-brand-orange mb-3 shadow-inner" />
              <div className="text-xs font-semibold text-brand-dark">Orange / Red</div>
              <div className="text-[11px] text-brand-dark/60">#FF3E1B</div>
            </div>

            <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-sm text-center">
              <div className="h-16 w-full rounded-xl bg-brand-grey mb-3 shadow-inner border border-gray-300" />
              <div className="text-xs font-semibold text-brand-dark">Grey</div>
              <div className="text-[11px] text-brand-dark/60">#D8D7DF</div>
            </div>

            <div className="rounded-2xl border border-brand-border bg-white p-4 shadow-sm text-center">
              <div className="h-16 w-full rounded-xl bg-white mb-3 shadow-sm border border-brand-border" />
              <div className="text-xs font-semibold text-brand-dark">Pure White</div>
              <div className="text-[11px] text-brand-dark/60">#FFFFFF</div>
            </div>
          </div>

          {/* Pillar Cards */}
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                <Car className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-brand-dark">
                {t("وضوح القسط والأوفر", "Clear Equity & Installments")}
              </h3>
              <p className="mt-2 text-sm text-brand-dark/70 leading-relaxed">
                {t(
                  "تحديد مبلغ التعويض للبائع وقيمة الأقساط المتبقية وعدد الشهور بكل وضوح دون غموض مالي.",
                  "Clear breakdown of the seller compensation fee, monthly payment, and remaining duration."
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-orange/10 text-brand-orange">
                <CreditCard className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-brand-dark">
                {t("العملة المعتمدة: الجنيه المصري", "Currency: Egyptian Pound")}
              </h3>
              <p className="mt-2 text-sm text-brand-dark/70 leading-relaxed">
                {t(
                  "تم ضبط التسعير والحسابات التمويلية لتناسب السوق المصري (ج.م / EGP) مع فواصل الأرقام الدقيقة.",
                  "Configured for Egyptian market pricing (EGP / ج.م) with localized formatting."
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-status-success">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-brand-dark">
                {t("موافقة جهة التمويل الرسمية", "Authorized Bank Approval")}
              </h3>
              <p className="mt-2 text-sm text-brand-dark/70 leading-relaxed">
                {t(
                  "تأكيد نظامي على أن انتقال الأقساط مشروط بموافقة شركة التمويل أو البنك لضمان قانونية المعاملة.",
                  "Guaranteed emphasis that all financing transfers require lender approval."
                )}
              </p>
            </div>
          </div>

          {/* Milestone 1 Status Checklist */}
          <div className="mt-12 rounded-2xl border border-brand-blue/30 bg-blue-50/50 p-6">
            <h4 className="text-base font-bold text-brand-dark flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-brand-blue" />
              <span>
                {t(
                  "منجزات المرحلة الأولى (Milestone 1 Checklist)",
                  "Milestone 1 Completed Checklist"
                )}
              </span>
            </h4>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-brand-dark/80">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-status-success" />
                <span>Next.js 16 (App Router) + TypeScript + Tailwind CSS v4</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-status-success" />
                <span>خط الإسكندرية (Alexandria Font) مدعوم للعربية والإنجليزية</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-status-success" />
                <span>هيكل المجلدات المعتمد مقسم بالميزات (Features)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-status-success" />
                <span>مفتاح التبديل ثنائي اللغة (RTL ↔ LTR)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-status-success" />
                <span>شعار المنصة المتطابق مع Brand Deck كـ SVG</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-status-success" />
                <span>بيئة Docker كاملة (docker-compose.yml + Dockerfile.dev)</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
