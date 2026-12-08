"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { StepIndicator } from "@/features/sell/components/StepIndicator";
import { CarInfoStep } from "@/features/sell/components/CarInfoStep";
import { FinancingStep } from "@/features/sell/components/FinancingStep";
import { PhotosStep } from "@/features/sell/components/PhotosStep";
import { ReviewStep } from "@/features/sell/components/ReviewStep";
import { SellFormData } from "@/features/sell/types/sellForm.types";
import { submitAuthenticatedListing } from "@/features/sell/services/sellService";
import { InstaPayPaymentPanel } from "@/features/payments/components/InstaPayPaymentPanel";
import {
  PaymentSubmitPayload,
  submitListingPayment,
} from "@/features/payments/services/paymentService";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  LayoutDashboard,
  Lock,
  LogIn,
  UserPlus,
  Loader2,
} from "lucide-react";

export default function SellPage() {
  const { t, dir } = useLanguage();
  const { user, token, isLoading: authLoading } = useAuth();

  const ArrowNextIcon = dir === "rtl" ? ArrowLeft : ArrowRight;
  const ArrowPrevIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  const [currentStep, setCurrentStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [createdListingId, setCreatedListingId] = useState<string | null>(null);
  const [uploadedCount, setUploadedCount] = useState<number>(0);
  const [expectedFee, setExpectedFee] = useState<number>(200);

  const [formData, setFormData] = useState<Partial<SellFormData>>({
    year: 2023,
    transmission: "automatic",
    fuelType: "petrol",
    mileageKm: 25000,
    photoFiles: [],
    images: [],
  });

  const [paymentData, setPaymentData] = useState<PaymentSubmitPayload>({
    senderName: "",
    senderInstapayIdentifier: "",
    transactionReference: "",
    transferDate: new Date().toISOString().slice(0, 10),
    amount: 200,
    receiptFile: null,
  });

  useEffect(() => {
    if (user?.email && !formData.sellerEmail) {
      setFormData((prev) => ({
        ...prev,
        sellerEmail: prev.sellerEmail || user.email || "",
      }));
    }
  }, [user, formData.sellerEmail]);

  const updateFormData = (partial: Partial<SellFormData>) => {
    setFormData((prev) => ({ ...prev, ...partial }));
    setErrorMsg(null);
  };

  const validateStep = (step: number): boolean => {
    if (step === 1) {
      if (!formData.sellerName || !formData.sellerPhone) {
        setErrorMsg(
          t(
            "يرجى إدخال اسم البائع ورقم الهاتف للتواصل والتحقق.",
            "Please enter seller name and phone number for verification."
          )
        );
        return false;
      }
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
      if (!formData.photoFiles || formData.photoFiles.length === 0) {
        setErrorMsg(
          t(
            "يرجى رفع صورة واحدة على الأقل للسيارة من جهازك للمتابعة.",
            "Please upload at least 1 real car photo from your device to proceed."
          )
        );
        return false;
      }
    } else if (step === 4) {
      if (!formData.legalAcknowledged) {
        setErrorMsg(
          t(
            "يجب الموافقة على الإقرار القانوني والتنظيمي للمتابعة إلى خطوة الدفع.",
            "You must agree to the legal transfer terms to proceed to payment."
          )
        );
        return false;
      }
    } else if (step === 5) {
      if (
        paymentData.senderName.trim().length < 2 ||
        paymentData.senderInstapayIdentifier.trim().length < 3 ||
        paymentData.transactionReference.trim().length < 3 ||
        !paymentData.transferDate
      ) {
        setErrorMsg(
          t(
            "يرجى إدخال جميع بيانات تحويل InstaPay المطلوبة (اسم المحول، المعرف، رقم المرجع، وتاريخ التحويل).",
            "Please complete all required InstaPay transfer fields (sender name, identifier, reference, and date)."
          )
        );
        return false;
      }
      if (!paymentData.amount || Number(paymentData.amount) < expectedFee) {
        setErrorMsg(
          t(
            `يجب أن لا يقل المبلغ المدفوع عن رسوم الإعلان (${expectedFee} ج.م).`,
            `Payment amount must be at least the listing fee (${expectedFee} EGP).`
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
      // Pre-fill sender name from sellerName when entering payment step
      if (currentStep === 4 && !paymentData.senderName && formData.sellerName) {
        setPaymentData((prev) => ({
          ...prev,
          senderName: formData.sellerName || "",
          senderInstapayIdentifier: prev.senderInstapayIdentifier || formData.sellerPhone || "",
        }));
      }
      setCurrentStep((prev) => Math.min(prev + 1, 5));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setErrorMsg(
        t(
          "يجب تسجيل الدخول أولاً قبل إرسال الإعلان والدفع.",
          "Please sign in before submitting your listing and payment."
        )
      );
      return;
    }
    if (!validateStep(5)) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      let targetListingId = createdListingId;

      if (!targetListingId) {
        const res = await submitAuthenticatedListing(formData as SellFormData, token);
        targetListingId = res.listingId;
        setCreatedListingId(res.listingId);
        setUploadedCount(res.imagesUploaded);
      }

      await submitListingPayment(targetListingId, paymentData, token);
      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setErrorMsg(
        err.message ||
          t(
            "حدث خطأ أثناء إرسال الإعلان أو بيانات الدفع. يرجى المراجعة والمحاولة مجدداً.",
            "Failed to submit listing or payment details. Please verify and try again."
          )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-brand-blue" />
        <p className="mt-3 text-xs font-semibold text-brand-dark/70">
          {t("جارٍ التحقق من حساب البائع...", "Checking seller authentication...")}
        </p>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className="min-h-screen bg-[#FBFBFC] py-16 px-4">
        <div className="mx-auto max-w-lg rounded-3xl border border-brand-border bg-white p-8 sm:p-10 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue mb-5">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-brand-dark">
            {t("تسجيل الدخول مطلوب لعرض سيارتك", "Sign In Required to List Your Car")}
          </h1>
          <p className="mt-2.5 text-xs sm:text-sm text-brand-dark/70 leading-relaxed">
            {t(
              "لضمان ربط الإعلان وبيانات الدفع بحسابك وإتاحة متابعة حالة المراجعة في أي وقت، يرجى تسجيل الدخول أو إنشاء حساب أولاً.",
              "To link your listing and payment with your account and track verification status, please sign in or register first."
            )}
          </p>

          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/login?redirect=/sell"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-blue px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition"
            >
              <LogIn className="h-4 w-4" />
              <span>{t("تسجيل الدخول", "Sign In")}</span>
            </Link>
            <Link
              href="/register?redirect=/sell"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-light px-6 py-3 text-xs font-bold text-brand-dark hover:bg-white transition"
            >
              <UserPlus className="h-4 w-4 text-brand-orange" />
              <span>{t("إنشاء حساب جديد", "Create Account")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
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
              "أدخل بيانات السيارة والتمويل والصور، ثم أرسل بيانات تحويل رسوم النشر عبر InstaPay لتبدأ المراجعة.",
              "Enter your car details, financing terms, and photos, then submit your InstaPay listing fee transfer for verification."
            )}
          </p>
        </div>

        {isSuccess ? (
          <div className="rounded-3xl border border-brand-border bg-white p-8 sm:p-12 text-center shadow-lg">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-status-success mb-6">
              <CheckCircle2 className="h-12 w-12" />
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-dark">
              {t(
                "تم إرسال الإعلان وبيانات الدفع بنجاح!",
                "Listing & Payment Submitted Successfully!"
              )}
            </h2>

            {createdListingId && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-light px-3.5 py-1.5 border border-brand-border text-xs font-mono text-brand-dark">
                <span>{t("رقم الإعلان المرجعي:", "Reference ID:")}</span>
                <span className="font-bold text-brand-blue">{createdListingId}</span>
              </div>
            )}

            <p className="mt-2 text-xs font-semibold text-brand-blue">
              {t(
                `تم رفع ${uploadedCount} صورة — حالة الدفع: بانتظار تحقق الإدارة`,
                `${uploadedCount} image(s) uploaded — Payment status: Awaiting admin verification`
              )}
            </p>

            <p className="mt-3 text-xs sm:text-sm text-brand-dark/70 max-w-md mx-auto leading-relaxed">
              {t(
                "يقوم فريق الإدارة الآن بالتحقق من تحويل InstaPay، وبمجرد تأكيد الدفع ينتقل الإعلان مباشرة لمراجعة البيانات والاعتماد. يمكنك متابعة كل خطوة من لوحة التحكم.",
                "Our team is verifying your InstaPay transfer. Once confirmed, your listing moves into the review queue. You can track every step from your dashboard."
              )}
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>{t("متابعة إعلاناتي وحالة الدفع", "Track in My Listings")}</span>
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
          <div className="rounded-3xl border border-brand-border bg-white p-6 sm:p-10 shadow-sm">
            <StepIndicator currentStep={currentStep} totalSteps={5} />

            {errorMsg && (
              <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-status-error flex items-center gap-2">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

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
                  files={formData.photoFiles || []}
                  onChange={(imgs) => updateFormData({ images: imgs })}
                  onFilesChange={(files) => updateFormData({ photoFiles: files })}
                />
              )}
              {currentStep === 4 && (
                <ReviewStep data={formData} onChange={updateFormData} />
              )}
              {currentStep === 5 && (
                <InstaPayPaymentPanel
                  value={paymentData}
                  onChange={(next) => {
                    setPaymentData(next);
                    setErrorMsg(null);
                  }}
                  onConfigLoaded={(cfg) => setExpectedFee(cfg.listing_fee_egp)}
                  disabled={isSubmitting}
                />
              )}
            </div>

            <div className="mt-10 flex items-center justify-between pt-6 border-t border-brand-border">
              {currentStep > 1 && !createdListingId ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-2 rounded-xl border border-brand-border bg-brand-light px-5 py-2.5 text-xs font-bold text-brand-dark hover:bg-white transition shadow-2xs cursor-pointer"
                >
                  <ArrowPrevIcon className="h-4 w-4" />
                  <span>{t("السابق", "Back")}</span>
                </button>
              ) : (
                <div />
              )}

              {currentStep < 5 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-6 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition shadow-sm cursor-pointer"
                >
                  <span>{t("التالي", "Next Step")}</span>
                  <ArrowNextIcon className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-orange px-8 py-3 text-xs font-bold text-white hover:bg-[#E5300E] transition shadow-md disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isSubmitting
                      ? t("جارٍ حفظ الإعلان وإرسال الدفع...", "Submitting Listing & Payment...")
                      : t("تأكيد وإرسال الإعلان والدفع", "Submit Listing & Payment")}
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
