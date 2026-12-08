"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { CarListing } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { getListingWhatsAppContact } from "../services/carService";
import { CarImageGallery } from "./CarImageGallery";
import { CarSpecsTable } from "./CarSpecsTable";
import { FinancingCard } from "@/features/financing/components/FinancingCard";
import { TransferRequirements } from "@/features/financing/components/TransferRequirements";
import { InquiryModal } from "@/features/inquiries/components/InquiryModal";
import { CarCard } from "./CarCard";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Share2,
  Calendar,
  Gauge,
  MapPin,
  Check,
} from "lucide-react";

interface CarDetailViewProps {
  car: CarListing;
  relatedCars: CarListing[];
}

export function CarDetailView({ car, relatedCars }: CarDetailViewProps) {
  const { lang, t, dir } = useLanguage();
  const ArrowBackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [whatsappState, setWhatsappState] = useState<{
    loading: boolean;
    available: boolean;
    url: string | null;
    errorMessage?: string | null;
  }>({
    loading: true,
    available: false,
    url: null,
  });

  useEffect(() => {
    let active = true;
    setWhatsappState((prev) => ({ ...prev, loading: true }));
    getListingWhatsAppContact(car.id, lang).then((res) => {
      if (!active) return;
      setWhatsappState({
        loading: false,
        available: Boolean(res.available && res.whatsapp_url),
        url: res.whatsapp_url || null,
        errorMessage: res.message || null,
      });
    });
    return () => {
      active = false;
    };
  }, [car.id, lang]);

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: car.title[lang],
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Navigation Breadcrumb / Back Link */}
        <div className="flex items-center justify-between pb-6">
          <Link
            href="/cars"
            className="inline-flex items-center gap-2 text-xs font-bold text-brand-dark/70 hover:text-brand-blue transition-colors"
          >
            <ArrowBackIcon className="h-4 w-4" />
            <span>{t("العودة إلى سوق السيارات", "Back to Marketplace")}</span>
          </Link>

          {/* Share Button */}
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-white px-3 py-1.5 text-xs font-semibold text-brand-dark shadow-2xs hover:bg-brand-light transition"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-status-success" />
                <span>{t("تم نسخ الرابط!", "Link Copied!")}</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-brand-blue" />
                <span>{t("مشاركة الإعلان", "Share")}</span>
              </>
            )}
          </button>
        </div>

        {/* Title & Quick Info Bar */}
        <div className="pb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="rounded-full bg-brand-dark px-3 py-1 text-xs font-bold text-white">
                  {car.year}
                </span>
                <span className="text-xs font-semibold text-brand-blue">
                  {car.brand}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-brand-dark tracking-tight">
                {car.title[lang]}
              </h1>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium text-brand-dark/70">
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4 text-brand-orange" />
                {car.city[lang]}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Gauge className="h-4 w-4 text-brand-blue" />
                {car.mileageKm.toLocaleString()} {t("كم", "km")}
              </span>
            </div>
          </div>
        </div>

        {/* Main Grid: Gallery & Specs (Left/Center) + Sticky Financing Card (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Media & Specifications (8 Cols) */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-8">
            {/* Gallery */}
            <CarImageGallery
              images={car.images}
              title={car.title[lang]}
              isVerified={car.financing.isVerified}
            />

            {/* Specifications Grid */}
            <CarSpecsTable car={car} />

            {/* Bank Transfer Requirements Checklist */}
            <TransferRequirements />
          </div>

          {/* Right Column: Sticky Financing Card (5 / 4 Cols) */}
          <aside className="lg:col-span-5 xl:col-span-4 sticky top-28">
            <FinancingCard
              financing={car.financing}
              listingStatus={car.status}
              sellerName={car.seller.name}
              onOpenInquiry={() => setInquiryOpen(true)}
              whatsapp={whatsappState}
            />
          </aside>
        </div>

        {/* Related / Similar Cars Section */}
        {relatedCars.length > 0 && (
          <div className="mt-20 pt-12 border-t border-brand-border">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h3 className="text-2xl font-extrabold text-brand-dark">
                  {t("سيارات ممولة مشابهة", "Similar Financed Vehicles")}
                </h3>
                <p className="text-xs text-brand-dark/60 mt-1">
                  {t(
                    "اكتشف خيارات أخرى تناسب ميزانيتك وقدرتك على سداد الأقساط.",
                    "Explore other models matching your installment preferences."
                  )}
                </p>
              </div>

              <Link
                href="/cars"
                className="text-xs font-bold text-brand-blue hover:underline"
              >
                {t("عرض كل السيارات", "View All Cars")}
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedCars.slice(0, 3).map((related) => (
                <CarCard key={related.id} car={related} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Inquiry Modal */}
      <InquiryModal
        isOpen={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        carId={car.id}
        carTitle={car.title[lang]}
        sellerEquity={car.financing.sellerCompensation}
        monthlyInstallment={car.financing.monthlyInstallment}
      />
    </div>
  );
}
