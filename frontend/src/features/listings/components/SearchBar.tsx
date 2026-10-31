"use client";

import React from "react";
import { Search, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface SearchBarProps {
  value: string;
  onChange: (query: string) => void;
  className?: string;
}

export function SearchBar({ value, onChange, className = "" }: SearchBarProps) {
  const { t } = useLanguage();

  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <Search className="absolute start-4 h-5 w-5 text-brand-dark/40 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t(
          "ابحث بالماركة، الموديل، المدينة (مثال: كورولا، القاهرة...)",
          "Search by brand, model, city (e.g. Corolla, Cairo...)"
        )}
        className="w-full rounded-2xl border border-brand-border bg-white py-3.5 ps-12 pe-10 text-sm text-brand-dark placeholder:text-brand-dark/40 shadow-xs transition-all focus:border-brand-blue focus:outline-none focus:ring-3 focus:ring-brand-blue/10"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute end-4 p-1 text-brand-dark/40 hover:text-brand-dark transition-colors"
          aria-label="Clear search"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
