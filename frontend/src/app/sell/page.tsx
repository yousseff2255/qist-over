"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { StepIndicator } from "@/features/sell/components/StepIndicator";
import { CarInfoStep } from "@/features/sell/components/CarInfoStep";
import { FinancingStep } from "@/features/sell/components/FinancingStep";
import { PhotosStep } from "@/features/sell/components/PhotosStep";
import { ReviewStep } from "@/features/sell/components/ReviewStep";
import { SellFormData } from "@/features/sell/types/sellForm.types";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  LayoutDashboard,
} from "lucide-react";

export default function SellPage() {
  const { lang, t, dir } = useLanguage();
  const router = useRouter();

  const ArrowNextIcon = dir === "rtl" ? ArrowLeft : ArrowRight;
  const ArrowPrevIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  const [currentStep, setCurrentStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Form state
  const [formData, setFormData] = useState<Partial<SellFormData>>({
    year: 2023,
    transmission: "automatic",
    fuelType: "petrol",
    mileageKm: 25000,
    images: [
      "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=800&q=80",
    ],
  });

  const updateFormData = (partial: Partial<SellFormData>) => {
    setFormData((prev) => ({ ...prev, ...partial }));
    setErrorMsg(null);
  };

  const validateStep = (step: number): boolean => {
    if (step === 1) {
      if (!formData.brand || !formData.model || !formData.city || !formData.color) {
        setErrorMsg(
          t(
            "يرجى استكمال الحقول المطلوبة (الماركة، الموديل، اللون، والمدينة).",
            "Please fill in all required fields (Brand, Model, Color, and City)."
          )
        );
        return false;
      }
    } else if (step === 2) {
      if (
        !formData.financingCompany ||
        !formData.monthlyInstallment ||
        !formData.remainingInstallments ||
        formData.sellerCompensation === undefined
      ) {
        setErrorMsg(
          t(
            "يرجى تحديد جهة التمويل، القسط الشهري، عدد الأقساط المتبقية، ومبلغ الأوفر.",
            "Please specify the lender, monthly installment, remaining terms, and seller equity."
          )
        );
        return false;
      }
    } else if (step === 3) {
      if (!formData.images || formData.images.length === 0) {
        setErrorMsg(
          t(
            "يرجى إضافة صورة واحدة على الأقل للسيارة للمتابعة.",
            "Please upload at least 1 car photo to proceed."
          )
        );
        return false;
      }
    } else if (step === 4) {
      if (!formData.legalAcknowledged) {
        setErrorMsg(
          t(
            "يجب الموافقة على الإقرار القانوني والتنظيمي للمتابعة.",
            "You must agree to the legal transfer terms to submit."
          )
        );
        return false;
      }
    }
    setErrorMsg(null);
    return true;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 4));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(4)) return;

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSuccess(true);
    }, 700);
  };

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-orange/10 px-3.5 py-1 text-xs font-bold text-brand-orange mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t("عرض سيارة ممولة للبيع", "List Financed Vehicle")}</span>
          </div>
          <h1 className="text-3xl font-extrabold text-brand-dark sm:text-4xl tracking-tight">
            {t("اعرض سيارتك واسترجع الأوفر", "List Your Car & Recover Equity")}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-brand-dark/70 max-w-lg mx-auto">
            {t(
              "خطوات بسيطة لعرض سيارتك الممولة أمام آلاف المشترين المستعدين لإكمال الأقساط بموافقة جهة التمويل.",
              "Simple steps to list your financed vehicle for buyers ready to take over installments legally."
            )}
          </p>
        </div>

        {isSuccess ? (
          /* Submission Success Screen */
          <div className="rounded-3xl border border-brand-border bg-white p-8 sm:p-12 text-center shadow-lg">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-status-success mb-6">
              <CheckCircle2 className="h-12 w-12" />
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-dark">
              {t("تم إرسال إعلانك بنجاح للمراجعة!", "Listing Submitted Successfully!")}
            </h2>

            <p className="mt-3 text-xs sm:text-sm text-brand-dark/70 max-w-md mx-auto leading-relaxed">
              {t(
                "سيقوم فريق إدارة قسط أوفر بمراجعة بيانات التمويل والتواصل معك خلال 24 ساعة لاعتماد الإعلان ونشره في السوق.",
                "Qest Awfar administrators will verify your financing details and activate your listing within 24 hours."
              )}
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>{t("متابعة إعلاناتي في لوحة التحكم", "View in User Dashboard")}</span>
              </Link>
              <Link
                href="/cars"
                className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-brand-light px-6 py-3 text-xs font-bold text-brand-dark hover:bg-white transition"
              >
                <span>{t("تصفح سوق السيارات", "Browse Marketplace")}</span>
              </Link>
            </div>
          </div>
        ) : (
          /* Multi-Step Wizard Container */
          <div className="rounded-3xl border border-brand-border bg-white p-6 sm:p-10 shadow-sm">
            {/* Step Indicator */}
            <StepIndicator currentStep={currentStep} totalSteps={4} />

            {/* Error Banner */}
            {errorMsg && (
              <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-status-error flex items-center gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Active Step Content */}
            <div className="mt-8">
              {currentStep === 1 && (
                <CarInfoStep data={formData} onChange={updateFormData} />
              )}
              {currentStep === 2 && (
                <FinancingStep data={formData} onChange={updateFormData} />
              )}
              {currentStep === 3 && (
                <PhotosStep
                  images={formData.images || []}
                  onChange={(imgs) => updateFormData({ images: imgs })}
                />
              )}
              {currentStep === 4 && (
                <ReviewStep data={formData} onChange={updateFormData} />
              )}
            </div>

            {/* Navigation Buttons */}
            <div className="mt-10 flex items-center justify-between pt-6 border-t border-brand-border">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-brand-light px-5 py-2.5 text-xs font-bold text-brand-dark hover:bg-white transition shadow-2xs"
                >
                  <ArrowPrevIcon className="h-4 w-4" />
                  <span>{t("السابق", "Back")}</span>
                </button>
              ) : (
                <div />
              )}

              {currentStep < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-6 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition shadow-sm"
                >
                  <span>{t("التالي", "Next Step")}</span>
                  <ArrowNextIcon className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-orange px-8 py-3 text-xs font-bold text-white hover:bg-[#E5300E] transition shadow-md disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isSubmitting
                      ? t("جارٍ النشر والاعتماد...", "Submitting...")
                      : t("تأكيد ونشر الإعلان", "Submit Listing")}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
