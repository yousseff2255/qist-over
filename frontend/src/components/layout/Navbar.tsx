"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/shared/Logo";
import { NAV_LINKS } from "@/lib/constants";
import {
  Menu,
  X,
  Globe,
  PlusCircle,
  LogIn,
  LogOut,
  ShieldCheck,
  LayoutDashboard,
} from "lucide-react";

export function Navbar() {
  const { lang, toggleLanguage, t } = useLanguage();
  const { user, isAdmin, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-brand-border bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Right side in RTL / Left in LTR: Logo */}
        <div className="flex items-center gap-8">
          <Logo variant="dark" size="md" />

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors hover:text-brand-blue ${
                    isActive
                      ? "text-brand-blue font-semibold"
                      : "text-brand-dark/80"
                  }`}
                >
                  {link.label[lang]}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                href="/admin"
                className={`inline-flex items-center gap-1 text-sm font-semibold transition-colors hover:text-brand-blue ${
                  pathname.startsWith("/admin")
                    ? "text-brand-blue"
                    : "text-brand-dark/80"
                }`}
              >
                <ShieldCheck className="h-4 w-4 text-brand-orange" />
                <span>{t("الإدارة", "Admin")}</span>
              </Link>
            )}
          </nav>
        </div>

        {/* Left side in RTL / Right in LTR: Actions */}
        <div className="hidden md:flex items-center gap-3">
          {/* Language Toggle */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 rounded-lg border border-brand-border px-3 py-1.5 text-xs font-medium text-brand-dark transition-all hover:bg-brand-light cursor-pointer"
            title={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
          >
            <Globe className="h-3.5 w-3.5 text-brand-blue" />
            <span>{lang === "ar" ? "English" : "عربي"}</span>
          </button>

          {/* Auth Controls */}
          {!isLoading && user ? (
            <div className="flex items-center gap-2">
              <Link
                href={isAdmin ? "/admin" : "/dashboard"}
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border bg-brand-light/70 px-3 py-1.5 text-xs font-semibold text-brand-dark hover:border-brand-blue transition"
              >
                {isAdmin ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-blue" />
                ) : (
                  <LayoutDashboard className="h-3.5 w-3.5 text-brand-blue" />
                )}
                <span className="max-w-[130px] truncate">{user.email}</span>
              </Link>
              <button
                onClick={handleLogout}
                title={t("تسجيل الخروج", "Sign Out")}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t("خروج", "Sign out")}</span>
              </button>
            </div>
          ) : (
            !isLoading && (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-brand-border px-3.5 py-1.5 text-xs font-bold text-brand-dark hover:bg-brand-light transition"
              >
                <LogIn className="h-3.5 w-3.5 text-brand-blue" />
                <span>{t("دخول / تسجيل", "Sign In")}</span>
              </Link>
            )
          )}

          {/* CTA: Post Listing */}
          <Link
            href="/sell"
            className="inline-flex items-center gap-2 rounded-full border border-brand-dark bg-brand-dark px-5 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-brand-blue hover:border-brand-blue"
          >
            <PlusCircle className="h-3.5 w-3.5 text-brand-orange" />
            <span>{t("اعرض سيارتك", "List a Car")}</span>
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-1 rounded-lg border border-brand-border px-2.5 py-1 text-xs font-medium text-brand-dark"
          >
            <Globe className="h-3.5 w-3.5 text-brand-blue" />
            <span>{lang === "ar" ? "EN" : "عربي"}</span>
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-brand-dark hover:text-brand-blue focus:outline-none"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-brand-border bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col space-y-3">
            {NAV_LINKS.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-brand-light font-semibold text-brand-blue"
                      : "text-brand-dark hover:bg-brand-light"
                  }`}
                >
                  {link.label[lang]}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-light flex items-center gap-2"
              >
                <ShieldCheck className="h-4 w-4 text-brand-orange" />
                <span>{t("لوحة الإدارة", "Admin Panel")}</span>
              </Link>
            )}
            <div className="pt-2 space-y-2 border-t border-brand-border/60">
              {user ? (
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-2.5 text-xs font-bold text-red-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t("تسجيل الخروج", "Sign Out")} ({user.email})</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-light py-2.5 text-xs font-bold text-brand-dark"
                >
                  <LogIn className="h-4 w-4 text-brand-blue" />
                  <span>{t("تسجيل الدخول / حساب جديد", "Sign In / Register")}</span>
                </Link>
              )}
              <Link
                href="/sell"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue py-2.5 text-center text-sm font-semibold text-white"
              >
                <PlusCircle className="h-4 w-4" />
                <span>{t("اعرض سيارتك الآن", "List Your Car Now")}</span>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
