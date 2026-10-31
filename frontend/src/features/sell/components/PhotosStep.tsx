"use client";

import React, { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { Camera, Plus, X, Image as ImageIcon, Sparkles } from "lucide-react";

interface PhotosStepProps {
  images: string[];
  onChange: (images: string[]) => void;
}

const SAMPLE_PHOTO_PRESETS = [
  "https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80",
  "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=800&q=80",
];

export function PhotosStep({ images, onChange }: PhotosStepProps) {
  const { t } = useLanguage();
  const [customUrl, setCustomUrl] = useState("");

  const handleAddSample = (url: string) => {
    if (!images.includes(url)) {
      onChange([...images, url]);
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (customUrl.trim() && !images.includes(customUrl.trim())) {
      onChange([...images, customUrl.trim()]);
      setCustomUrl("");
    }
  };

  const handleRemove = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-brand-border pb-4">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("صور السيارة عالية الجودة", "Vehicle Photos")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "أضف صوراً واضحة للسيارة من الخارج والداخل، عداد الكيلومترات، وصالون السيارة لزيادة ثقة المشترين.",
            "Upload clear exterior, interior, dashboard, and odometer photos to attract verified buyers."
          )}
        </p>
      </div>

      {/* Upload Dropzone Container */}
      <div className="rounded-3xl border-2 border-dashed border-brand-border bg-brand-light/40 p-8 text-center transition-all hover:bg-brand-light/70">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue mb-4">
          <Camera className="h-7 w-7" />
        </div>
        <h4 className="text-sm font-bold text-brand-dark">
          {t("اختر صور السيارة أو اسحبها هنا", "Upload or drag car photos here")}
        </h4>
        <p className="text-xs text-brand-dark/50 mt-1">
          {t("يدعم صور JPG و PNG عالية الدقة", "Supports high-resolution JPG & PNG images")}
        </p>

        {/* Quick Presets for Demo */}
        <div className="mt-6 pt-4 border-t border-brand-border/60">
          <span className="text-[11px] font-bold text-brand-dark/60 uppercase tracking-wider block mb-2">
            {t("أو اختر من النماذج الجاهزة للمعاينة السريعة:", "Or select sample photos for quick demo preview:")}
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {SAMPLE_PHOTO_PRESETS.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAddSample(url)}
                className="inline-flex items-center gap-1 rounded-xl bg-white border border-brand-border px-3 py-1.5 text-xs font-semibold text-brand-dark hover:border-brand-blue hover:text-brand-blue transition shadow-2xs"
              >
                <Plus className="h-3 w-3" />
                <span>
                  {t("صورة", "Photo")} {idx + 1}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom URL Input */}
        <div className="mt-4 max-w-md mx-auto">
          <div className="flex gap-2">
            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder={t("أو أدخل رابط صورة مباشر...", "Or paste direct image URL...")}
              className="flex-1 rounded-xl border border-brand-border bg-white px-3 py-2 text-xs text-brand-dark focus:border-brand-blue focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCustom}
              className="rounded-xl bg-brand-dark px-4 py-2 text-xs font-bold text-white hover:bg-brand-blue transition"
            >
              {t("إضافة", "Add")}
            </button>
          </div>
        </div>
      </div>

      {/* Selected Photos Grid Preview */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-bold text-brand-dark uppercase tracking-wider">
            {t("الصور المختارة", "Selected Photos")} ({images.length})
          </h4>
          {images.length === 0 && (
            <span className="text-xs font-medium text-brand-orange">
              {t("مطلوب صورة واحدة على الأقل", "At least 1 photo required")}
            </span>
          )}
        </div>

        {images.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="group relative aspect-[16/10] overflow-hidden rounded-2xl border border-brand-border bg-brand-light shadow-xs"
              >
                <img
                  src={img}
                  alt={`Selected photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  className="absolute top-2 end-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-status-error transition shadow-md"
                  aria-label="Remove photo"
                >
                  <X className="h-4 w-4" />
                </button>
                {idx === 0 && (
                  <span className="absolute bottom-2 start-2 rounded-md bg-brand-dark/90 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                    {t("الصورة الرئيسية", "Main Cover")}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-brand-border/60 bg-brand-light/30 p-6 text-center text-xs text-brand-dark/40">
            {t("لم يتم اختيار أي صور حتى الآن.", "No photos added yet.")}
          </div>
        )}
      </div>
    </div>
  );
}
