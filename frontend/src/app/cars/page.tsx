"use client";

import React, { useState, useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { CarListing } from "@/types";
import { CarFilters, SortOption } from "@/features/listings/types/filter.types";
import { searchCars } from "@/features/cars/services/carService";
import { CarCard } from "@/features/cars/components/CarCard";
import { SearchBar } from "@/features/listings/components/SearchBar";
import { SortSelector } from "@/features/listings/components/SortSelector";
import { FilterPanel } from "@/features/listings/components/FilterPanel";
import { ActiveFilters } from "@/features/listings/components/ActiveFilters";
import { EmptyState } from "@/components/shared/EmptyState";
import { SlidersHorizontal, Car as CarIcon, X, ShieldAlert, Sparkles } from "lucide-react";

export default function MarketplacePage() {
  const { lang, t } = useLanguage();

  const [filters, setFilters] = useState<CarFilters>({
    brand: "all",
    city: "all",
    transmission: "all",
  });
  const [sort, setSort] = useState<SortOption>("newest");
  const [cars, setCars] = useState<CarListing[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  // Fetch / filter cars whenever filters or sort changes
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    searchCars(filters, sort).then((data) => {
      if (isMounted) {
        setCars(data);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [filters, sort]);

  const handleResetFilters = () => {
    setFilters({
      brand: "all",
      city: "all",
      transmission: "all",
    });
  };

  const handleRemoveSingleFilter = (key: keyof CarFilters) => {
    setFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const activeFiltersCount = Object.keys(filters).filter((k) => {
    const val = filters[k as keyof CarFilters];
    return val !== undefined && val !== "" && val !== "all" && val !== false;
  }).length;

  return (
    <div className="min-h-screen bg-[#FBFBFC] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="border-b border-brand-border pb-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue/10 px-3 py-1 text-xs font-bold text-brand-blue mb-3">
                <CarIcon className="h-3.5 w-3.5" />
                <span>{t("سوق السيارات الممولة في مصر", "Financed Cars Marketplace Egypt")}</span>
              </div>
              <h1 className="text-3xl font-extrabold text-brand-dark sm:text-4xl tracking-tight">
                {t("تصفح جميع السيارات المتاحة", "Browse Available Financed Cars")}
              </h1>
              <p className="mt-2 text-sm text-brand-dark/70 max-w-2xl">
                {t(
                  "قارن بين عروض التنازل، استعرض قيمة الأوفر المطلوب والقسط الشهري المتبقي، وتواصل مع البائع مباشرة دون وسيط.",
                  "Compare equity takeover deals, review seller compensation and monthly installments, and connect directly with car owners."
                )}
              </p>
            </div>

            {/* Total Results Count */}
            <div className="flex-shrink-0 text-xs font-semibold text-brand-dark/70">
              {loading ? (
                <span>{t("جارٍ البحث...", "Searching...")}</span>
              ) : (
                <span>
                  {cars.length}{" "}
                  {cars.length === 1
                    ? t("سيارة متوفرة", "vehicle available")
                    : t("سيارات متوفرة", "vehicles available")}
                </span>
              )}
            </div>
          </div>

          {/* Search Bar & Quick Controls */}
          <div className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            <div className="w-full flex-1">
              <SearchBar
                value={filters.query || ""}
                onChange={(q) => setFilters((prev) => ({ ...prev, query: q }))}
              />
            </div>

            <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2">
              {/* Mobile Filter Toggle Button */}
              <button
                onClick={() => setMobileFilterOpen(true)}
                className="relative lg:hidden inline-flex items-center gap-2 rounded-2xl border border-brand-border bg-white px-4 py-3 text-xs font-bold text-brand-dark shadow-2xs hover:bg-brand-light transition"
              >
                <SlidersHorizontal className="h-4 w-4 text-brand-blue" />
                <span>{t("الفلاتر", "Filters")}</span>
                {activeFiltersCount > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-orange text-[10px] font-extrabold text-white">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              {/* Sort Selector */}
              <SortSelector value={sort} onChange={setSort} />
            </div>
          </div>

          {/* Active Filter Pills */}
          <ActiveFilters
            filters={filters}
            onRemove={handleRemoveSingleFilter}
            onReset={handleResetFilters}
          />
        </div>

        {/* Main Content Layout: Sidebar + Listings Grid */}
        <div className="mt-8 flex items-start gap-8">
          {/* Desktop Filter Sidebar */}
          <aside className="hidden lg:block w-72 flex-shrink-0 rounded-3xl border border-brand-border bg-white p-6 shadow-xs sticky top-28">
            <FilterPanel
              filters={filters}
              onChange={setFilters}
              onReset={handleResetFilters}
            />
          </aside>

          {/* Listings Results Area */}
          <main className="flex-1 min-w-0">
            {/* Legal Notice Box */}
            <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 flex items-center gap-3 text-xs text-brand-dark/80">
              <ShieldAlert className="h-5 w-5 text-brand-blue flex-shrink-0" />
              <p>
                {t(
                  "تذكير: جميع صفقات نقل التمويل مشروطة بالحصول على موافقة خطية ورسمية من البنك أو شركة التمويل المالكة.",
                  "Reminder: All loan transfer arrangements remain subject to formal written consent from the lender."
                )}
              </p>
            </div>

            {loading ? (
              /* Loading Skeleton Grid */
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="h-80 rounded-2xl bg-white border border-brand-border p-4 animate-pulse flex flex-col justify-between"
                  >
                    <div className="h-40 rounded-xl bg-brand-light w-full" />
                    <div className="space-y-2 mt-4">
                      <div className="h-4 bg-brand-light rounded-md w-3/4" />
                      <div className="h-3 bg-brand-light rounded-md w-1/2" />
                    </div>
                    <div className="h-10 bg-brand-light rounded-xl mt-4" />
                  </div>
                ))}
              </div>
            ) : cars.length === 0 ? (
              /* Empty State */
              <EmptyState onReset={handleResetFilters} />
            ) : (
              /* Grid of Car Cards */
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {cars.map((car) => (
                  <CarCard key={car.id} car={car} />
                ))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Filters Slide-over / Modal */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs lg:hidden">
          <div className="relative w-full max-w-xs sm:max-w-sm h-full bg-white p-6 shadow-2xl overflow-y-auto flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-brand-border mb-4">
              <h3 className="text-base font-bold text-brand-dark">
                {t("تصفية نتائج السيارات", "Filter Vehicles")}
              </h3>
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="p-1.5 rounded-full text-brand-dark/60 hover:bg-brand-light"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1">
              <FilterPanel
                filters={filters}
                onChange={setFilters}
                onReset={handleResetFilters}
                isMobileDrawer={true}
                onCloseMobile={() => setMobileFilterOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
