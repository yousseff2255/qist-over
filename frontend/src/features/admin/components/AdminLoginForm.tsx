"use client";

import React, { useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
} from "lucide-react";

interface AdminLoginFormProps {
  onLogin: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  externalError?: string | null;
  isLoading?: boolean;
}

export function AdminLoginForm({
  onLogin,
  externalError,
  isLoading = false,
}: AdminLoginFormProps) {
  const { lang, t, dir } = useLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const error = localError || externalError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setLocalError(
        t(
          "يرجى إدخال البريد الإلكتروني للمسؤول.",
          "Please enter your admin email."
        )
      );
      return;
    }

    if (!password) {
      setLocalError(
        t("يرجى إدخال كلمة المرور.", "Please enter your password.")
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await onLogin(cleanEmail, password);
      if (!result.success && result.error) {
        setLocalError(result.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = isLoading || submitting;

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-3xl border border-brand-border/80 p-8 sm:p-10 shadow-xl shadow-slate-900/5 relative overflow-hidden">
        {/* Subtle decorative background gradient accent */}
        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-brand-blue via-brand-orange to-brand-blue" />

        {/* Portal Icon Header */}
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-brand-light flex items-center justify-center text-brand-blue border border-brand-border/80 shadow-xs mb-4">
            <ShieldCheck className="w-8 h-8 text-brand-blue" />
          </div>
          <span className="inline-block text-[11px] font-bold tracking-wider text-brand-orange uppercase px-3 py-1 rounded-full bg-brand-orange/10 mb-2">
            {t("بوابة الإدارة والاعتماد", "Admin & Moderation Portal")}
          </span>
          <h2 className="text-2xl font-extrabold text-brand-dark tracking-tight">
            {t("تسجيل دخول المشرف", "Admin Sign In")}
          </h2>
          <p className="text-xs text-brand-dark/60 mt-1.5 leading-relaxed">
            {t(
              "سجل الدخول بحساب المشرف لمراجعة طلبات التمويل والإعلانات المعلقة واعتمادها.",
              "Sign in with your admin credentials to review and moderate pending vehicle listings."
            )}
          </p>
        </div>

        {/* Error Alert Box */}
        {error && (
          <div className="mb-6 rounded-2xl bg-red-50 border border-red-200/80 p-4 text-xs text-red-700 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed font-medium">{error}</div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email Field */}
          <div>
            <label className="block text-xs font-bold text-brand-dark mb-1.5">
              {t("البريد الإلكتروني", "Email Address")}
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (localError) setLocalError(null);
                }}
                disabled={isBusy}
                placeholder="admin@qestawfar.com"
                dir="ltr"
                className="w-full h-12 px-4 ps-11 rounded-xl border border-brand-border bg-white text-sm text-brand-dark placeholder:text-brand-dark/40 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue transition-all disabled:opacity-50"
              />
              <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-brand-dark/40">
                <Mail className="w-4 h-4" />
              </div>
            </div>
          </div>

          {/* Password Field */}
          <div>
            <label className="block text-xs font-bold text-brand-dark mb-1.5">
              {t("كلمة المرور", "Password")}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                disabled={isBusy}
                placeholder="••••••••••••"
                dir="ltr"
                className="w-full h-12 px-4 ps-11 pe-11 rounded-xl border border-brand-border bg-white text-sm text-brand-dark placeholder:text-brand-dark/40 focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue transition-all disabled:opacity-50"
              />
              <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none text-brand-dark/40">
                <Lock className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
                className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-brand-dark/40 hover:text-brand-dark transition-colors"
                title={showPassword ? t("إخفاء", "Hide") : t("إظهار", "Show")}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isBusy}
            className="w-full h-12 mt-2 rounded-xl bg-brand-blue text-white font-bold text-sm shadow-md hover:bg-brand-blue/90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t("جارٍ التحقق وتسجيل الدخول...", "Authenticating...")}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>{t("تسجيل الدخول للوحة الإدارة", "Sign In to Admin Panel")}</span>
              </>
            )}
          </button>
        </form>

        {/* Security Notice */}
        <div className="mt-8 pt-6 border-t border-brand-border/60 text-center">
          <p className="text-[11px] text-brand-dark/50 leading-relaxed flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-brand-dark/40 shrink-0" />
            <span>
              {t(
                "منطقة مشفرة ومحمية بـ Supabase Auth وصلاحيات الأدمن.",
                "Encrypted area secured by Supabase Auth and admin permissions."
              )}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

interface AccessDeniedCardProps {
  userEmail?: string | null;
  onLogout: () => Promise<void>;
}

export function AccessDeniedCard({ userEmail, onLogout }: AccessDeniedCardProps) {
  const { t } = useLanguage();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-3xl border border-red-200 p-8 sm:p-10 shadow-xl text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-red-100 flex items-center justify-center text-red-600 mb-4">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <span className="inline-block text-[11px] font-bold text-red-600 uppercase px-3 py-1 rounded-full bg-red-100/70 mb-2">
          {t("غير مصرح بالوصول", "Access Denied")}
        </span>
        <h2 className="text-xl font-extrabold text-brand-dark mb-2">
          {t("الحساب لا يمتلك صلاحيات المشرف", "Not an Authorized Administrator")}
        </h2>
        <p className="text-xs text-brand-dark/70 leading-relaxed mb-4">
          {t(
            "تم تسجيل دخولك بنجاح بالبريد الإلكتروني أدناه، ولكن ليس لديك صلاحية المشرف (admin) في قاعدة بيانات قسط أوفر.",
            "You are authenticated, but your account lacks the 'admin' role in public.users."
          )}
        </p>

        {userEmail && (
          <div className="inline-block px-3 py-1.5 rounded-lg bg-brand-light text-xs font-mono text-brand-dark/80 mb-6 border border-brand-border">
            {userEmail}
          </div>
        )}

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full h-11 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {loggingOut ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <span>{t("تسجيل الخروج والتبديل لحساب آخر", "Sign Out & Switch Account")}</span>
          )}
        </button>
      </div>
    </div>
  );
}
