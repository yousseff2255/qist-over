"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { Car, Landmark, Camera, CheckCircle } from "lucide-react";

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
}

export function StepIndicator({ currentStep, totalSteps }: StepIndicatorProps) {
  const { t } = useLanguage();

  const steps = [
    { num: 1, title: t("بيانات السيارة", "Car Details"), icon: Car },
    { num: 2, title: t("بيانات التمويل والأوفر", "Financing & Equity"), icon: Landmark },
    { num: 3, title: t("صور السيارة", "Photos"), icon: Camera },
    { num: 4, title: t("المراجعة والاعتماد", "Review & Submit"), icon: CheckCircle },
  ];

  const progressPercent = ((currentStep - 1) / (totalSteps - 1)) * 100;

  return (
    <div className="w-full">
      {/* Progress line */}
      <div className="relative mb-6">
        <div className="absolute top-1/2 inset-x-0 h-1 -translate-y-1/2 bg-brand-border rounded-full" />
        <div
          className="absolute top-1/2 start-0 h-1 -translate-y-1/2 bg-brand-blue rounded-full transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />

        {/* Step dots */}
        <div className="relative flex justify-between items-center">
          {steps.map((s) => {
            const isCompleted = s.num < currentStep;
            const isCurrent = s.num === currentStep;
            const Icon = s.icon;

            return (
              <div key={s.num} className="flex flex-col items-center">
                <div
                  className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 transition-all ${
                    isCompleted
                      ? "border-brand-blue bg-brand-blue text-white"
                      : isCurrent
                      ? "border-brand-blue bg-white text-brand-blue shadow-md shadow-brand-blue/20 ring-4 ring-brand-blue/10"
                      : "border-brand-border bg-white text-brand-dark/40"
                  }`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <span
                  className={`mt-2 text-[11px] sm:text-xs font-bold transition-colors text-center ${
                    isCurrent
                      ? "text-brand-blue"
                      : isCompleted
                      ? "text-brand-dark"
                      : "text-brand-dark/40"
                  }`}
                >
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
