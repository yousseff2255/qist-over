"use client";

import React, { useState, useEffect } from "react";
import { ShieldCheck, Camera, ImageOff, ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface CarImageGalleryProps {
  images: string[];
  title: string;
  isVerified?: boolean;
}

export function CarImageGallery({
  images,
  title,
  isVerified = false,
}: CarImageGalleryProps) {
  const { t, dir } = useLanguage();
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Use strictly genuine uploaded images; never pad with fake or demo stock photography
  const galleryImages = React.useMemo(
    () =>
      Array.isArray(images)
        ? images.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
        : [],
    [images]
  );

  useEffect(() => {
    if (selectedIndex >= galleryImages.length) {
      setSelectedIndex(0);
    }
  }, [galleryImages.length, selectedIndex]);

  const handlePrev = () => {
    if (galleryImages.length <= 1) return;
    setSelectedIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const handleNext = () => {
    if (galleryImages.length <= 1) return;
    setSelectedIndex((prev) => (prev + 1) % galleryImages.length);
  };

  // Clean neutral empty-image state when no images were uploaded
  if (galleryImages.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-slate-100 border border-brand-border shadow-xs flex flex-col items-center justify-center text-center p-6">
          <div className="h-14 w-14 rounded-2xl bg-white border border-brand-border flex items-center justify-center text-brand-dark/40 mb-3 shadow-2xs">
            <ImageOff className="h-7 w-7" />
          </div>
          <p className="text-sm font-bold text-brand-dark/70">
            {t("لا توجد صور مرفوعة لهذه السيارة", "No images uploaded for this vehicle")}
          </p>
          <p className="text-xs text-brand-dark/50 mt-1">
            {t("لم يقم البائع بإرفاق صور إضافية حالياً.", "The seller has not attached any vehicle photos yet.")}
          </p>

          <div className="absolute top-4 inset-x-4 flex items-center justify-between pointer-events-none">
            {isVerified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-status-success backdrop-blur-md shadow-xs">
                <ShieldCheck className="h-4 w-4" />
                <span>{t("بيانات تمويل موثقة", "Verified Loan Data")}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-brand-dark/70 backdrop-blur-md shadow-xs">
                <span>{t("بيانات معلنة من البائع", "Self-Reported Data")}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Main Image Container */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-brand-light border border-brand-border shadow-xs">
        <img
          src={galleryImages[selectedIndex]}
          alt={`${title} - ${selectedIndex + 1}`}
          className="h-full w-full object-cover transition-all duration-300"
        />

        {/* Verification & Count overlay badges */}
        <div className="absolute top-4 inset-x-4 flex items-center justify-between pointer-events-none">
          {isVerified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-status-success backdrop-blur-md shadow-xs">
              <ShieldCheck className="h-4 w-4" />
              <span>{t("بيانات تمويل موثقة", "Verified Loan Data")}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-brand-dark/70 backdrop-blur-md shadow-xs">
              <span>{t("بيانات معلنة من البائع", "Self-Reported Data")}</span>
            </span>
          )}

          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-dark/80 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
            <Camera className="h-3.5 w-3.5" />
            <span>
              {selectedIndex + 1} / {galleryImages.length}
            </span>
          </span>
        </div>

        {/* Navigation Arrows (only when multiple real images exist) */}
        {galleryImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={dir === "rtl" ? handleNext : handlePrev}
              aria-label={t("الصورة السابقة", "Previous image")}
              className="absolute start-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs hover:bg-black/75 transition cursor-pointer"
            >
              {dir === "rtl" ? (
                <ChevronRight className="h-5 w-5" />
              ) : (
                <ChevronLeft className="h-5 w-5" />
              )}
            </button>
            <button
              type="button"
              onClick={dir === "rtl" ? handlePrev : handleNext}
              aria-label={t("الصورة التالية", "Next image")}
              className="absolute end-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs hover:bg-black/75 transition cursor-pointer"
            >
              {dir === "rtl" ? (
                <ChevronLeft className="h-5 w-5" />
              ) : (
                <ChevronRight className="h-5 w-5" />
              )}
            </button>
          </>
        )}
      </div>

      {/* Thumbnails Row (only displayed when listing has more than 1 genuine image) */}
      {galleryImages.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
          {galleryImages.map((img, idx) => {
            const isSelected = selectedIndex === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`relative aspect-[16/10] overflow-hidden rounded-2xl border-2 transition-all cursor-pointer ${
                  isSelected
                    ? "border-brand-blue shadow-md scale-98 ring-2 ring-brand-blue/20"
                    : "border-brand-border/80 hover:border-brand-dark/40 opacity-80 hover:opacity-100"
                }`}
              >
                <img
                  src={img}
                  alt={`${title} thumbnail ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
