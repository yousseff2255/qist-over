"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { SupportedLanguage } from "@/types";

interface LanguageContextType {
  lang: SupportedLanguage;
  dir: "rtl" | "ltr";
  toggleLanguage: () => void;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (ar: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguage>("ar");

  useEffect(() => {
    // Check localStorage for saved preference on mount
    const saved = localStorage.getItem("qest_lang") as SupportedLanguage;
    if (saved === "ar" || saved === "en") {
      setLangState(saved);
    }
  }, []);

  const dir = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem("qest_lang", lang);
  }, [lang, dir]);

  const toggleLanguage = () => {
    setLangState((prev) => (prev === "ar" ? "en" : "ar"));
  };

  const setLanguage = (newLang: SupportedLanguage) => {
    setLangState(newLang);
  };

  const t = (ar: string, en: string) => (lang === "ar" ? ar : en);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dir,
        toggleLanguage,
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}

