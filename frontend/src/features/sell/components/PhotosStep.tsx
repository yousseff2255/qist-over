"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import { X, Upload } from "lucide-react";

interface PhotosStepProps {
  images: string[];
  onChange: (images: string[]) => void;
  onFilesChange?: (files: File[]) => void;
  files?: File[];
}

export function PhotosStep({ images, onChange, onFilesChange, files = [] }: PhotosStepProps) {
  const { t } = useLanguage();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const selectedFiles = Array.from(e.target.files);
    const updatedFiles = [...files, ...selectedFiles].slice(0, 10);
    if (onFilesChange) {
      onFilesChange(updatedFiles);
    }
    const newPreviews = selectedFiles.map((f) => URL.createObjectURL(f));
    onChange([...images, ...newPreviews].slice(0, 10));
    e.target.value = "";
  };

  const handleRemove = (index: number) => {
    onChange(images.filter((_, i) => i !== index));
    if (onFilesChange && files.length > index) {
      onFilesChange(files.filter((_, i) => i !== index));
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-brand-border pb-4">
        <h3 className="text-lg font-bold text-brand-dark">
          {t("صور السيارة عالية الجودة", "Vehicle Photos")}
        </h3>
        <p className="text-xs text-brand-dark/60 mt-1">
          {t(
            "أضف صوراً حقيقية واضحة للسيارة من الخارج والداخل وعداد الكيلومترات (الحد الأقصى 10 صور).",
            "Upload clear real photos of the exterior, interior, and odometer (max 10 photos)."
          )}
        </p>
      </div>

      {/* Upload Dropzone Container */}
      <div className="rounded-3xl border-2 border-dashed border-brand-border bg-brand-light/40 p-8 text-center transition-all hover:bg-brand-light/70">
        <input
          type="file"
          id="car-photos-input"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelect}
          className="hidden"
        />
        <label
          htmlFor="car-photos-input"
          className="cursor-pointer flex flex-col items-center justify-center"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue mb-4 transition hover:scale-105">
            <Upload className="h-7 w-7" />
          </div>
          <h4 className="text-sm font-bold text-brand-dark hover:text-brand-blue transition">
            {t("اضغط هنا لاختيار صور من جهازك", "Click here to upload photos from your device")}
          </h4>
          <p className="text-xs text-brand-dark/50 mt-1">
            {t(
              "يدعم صور JPG و PNG و WebP حتى 5 ميجابايت لكل صورة",
              "Supports JPG, PNG & WebP images up to 5 MB each"
            )}
          </p>
        </label>
      </div>

      {/* Selected Photos Gallery */}
      {images.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-brand-dark">
              {t("الصور المحددة", "Selected Photos")} ({images.length}/10)
            </span>
            <span className="text-[11px] text-brand-dark/60">
              {t("الصورة الأولى هي الصورة الرئيسية للإعلان", "First image is the primary cover photo")}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((url, index) => (
              <div
                key={index}
                className="group relative aspect-4/3 overflow-hidden rounded-2xl border border-brand-border bg-brand-light shadow-2xs"
              >
                <img
                  src={url}
                  alt={`Preview ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute top-2 start-2 rounded-lg bg-brand-blue/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs backdrop-blur-xs">
                    {t("الرئيسية", "Cover")}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  className="absolute top-2 end-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white opacity-90 transition hover:bg-status-error cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
