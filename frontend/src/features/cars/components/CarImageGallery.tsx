"use client";

import React, { useState } from "react";
import { ShieldCheck, Camera } from "lucide-react";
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
  const { t } = useLanguage();
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Fallback if car has only 1 image: provide complementary viewing angles
  const galleryImages =
    images.length > 1
      ? images
      : [
          images[0],
          "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=800&q=80",
          "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80",
        ];

  return (
    <div className="flex flex-col gap-3">
      {/* Main Image Container */}
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-brand-light border border-brand-border shadow-xs">
        <img
          src={galleryImages[selectedIndex]}
          alt={`${title} - view ${selectedIndex + 1}`}
          className="h-full w-full object-cover transition-all duration-300"
        />

        {/* Verification overlay badge */}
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
      </div>

      {/* Thumbnails Row */}
      <div className="grid grid-cols-4 gap-3">
        {galleryImages.map((img, idx) => {
          const isSelected = selectedIndex === idx;
          return (
            <button
              key={idx}
              onClick={() => setSelectedIndex(idx)}
              className={`relative aspect-[16/10] overflow-hidden rounded-2xl border-2 transition-all ${
                isSelected
                  ? "border-brand-blue shadow-md scale-98 ring-2 ring-brand-blue/20"
                  : "border-brand-border/80 hover:border-brand-dark/40 opacity-80 hover:opacity-100"
              }`}
            >
              <img
                src={img}
                alt={`Thumbnail ${idx + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
