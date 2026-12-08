"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import {
  ShieldCheck,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogIn,
  UserPlus,
} from "lucide-react";

interface AuthFormProps {
  initialMode?: "login" | "register";
}

function getSafeRedirectPath(rawRedirect: string | null): string | null {
  if (!rawRedirect) return null;
  const trimmed = rawRedirect.trim();
  // Prevent open redirect vulnerabilities: only allow relative internal paths
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return null;
  }
  return trimmed;
}

export function AuthForm({ initialMode = "login" }: AuthFormProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, role, isLoading, login, register } = useAuth();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const requestedRedirect = getSafeRedirectPath(searchParams.get("redirect"));

  const navigateByRole = React.useCallback(
    (userRole: string | null | undefined) => {
      if (userRole === "admin") {
        router.replace("/admin");
        return;
      }
      if (requestedRedirect && !requestedRedirect.startsWith("/admin")) {
        router.replace(requestedRedirect);
        return;
      }
      router.replace("/dashboard");
    },
    [router, requestedRedirect]
  );

  // Redirect automatically if already authenticated
  useEffect(() => {
    if (!isLoading && user && role) {
      navigateByRole(role);
    }
  }, [isLoading, user, role, navigateByRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;

    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim();
    if (mode === "register" && fullName.trim().length < 2) {
      setErrorMsg(t("يرجى إدخال الاسم الكامل (حرفين على الأقل).", "Please enter your full name (at least 2 characters)."));
      return;
    }
    if (!cleanEmail) {
      setErrorMsg(t("يرجى إدخال البريد الإلكتروني.", "Please enter your email."));
      return;
    }
    if (!password) {
      setErrorMsg(t("يرجى إدخال كلمة المرور.", "Please enter your password."));
      return;
    }

    if (mode === "register") {
      if (password.length < 6) {
        setErrorMsg(
          t(
            "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.",
            "Password must be at least 6 characters."
          )
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(
          t("كلمتا المرور غير متطابقتين.", "Passwords do not match.")
        );
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await login(cleanEmail, password);
        if (!res.success) {
          setErrorMsg(
            res.error ||
              t(
                "تعذر تسجيل الدخول. يرجى مراجعة البيانات.",
                "Sign in failed. Please check your credentials."
              )
          );
          return;
        }
        navigateByRole(res.role);
      } else {
        const res = await register(cleanEmail, password, fullName);
        if (!res.success) {
          setErrorMsg(
            res.error ||
              t(
                "تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.",
                "Registration failed. Please try again."
              )
          );
          return;
        }
        if (res.needsConfirmation) {
          setInfoMsg(
            t(
              "تم إنشاء حسابك بنجاح! يرجى مراجعة بريدك الإلكتروني لتأكيد الحساب ثم تسجيل الدخول.",
              "Account created! Please verify your email address before signing in."
            )
          );
          setMode("login");
          setPassword("");
          setConfirmPassword("");
          return;
        }
        navigateByRole(res.role);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (isLoading || (user && role)) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-brand-blue" />
        <p className="mt-3 text-xs font-semibold text-brand-dark/70">
          {t("جارٍ التحقق من الجلسة والتوجيه...", "Checking session & redirecting...")}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-3xl border border-brand-border/80 p-8 sm:p-10 shadow-xl shadow-slate-900/5 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-brand-blue via-brand-orange to-brand-blue" />

        {/* Header */}
        <div className="text-center mb-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-brand-light flex items-center justify-center text-brand-blue border border-brand-border/80 shadow-xs mb-4">
            <ShieldCheck className="w-7 h-7 text-brand-blue" />
          </div>
          <h1 className="text-2xl font-extrabold text-brand-dark tracking-tight">
            {mode === "login"
              ? t("تسجيل الدخول إلى قسط أوفر", "Sign In to Qest Awfar")
              : t("إنشاء حساب جديد", "Create an Account")}
          </h1>
          <p className="text-xs text-brand-dark/60 mt-1.5 leading-relaxed">
            {mode === "login"
              ? t(
                  "بوابة دخول موحدة للبائعين، المشترين، وفريق الإدارة.",
                  "Unified sign-in portal for sellers, buyers, and administrators."
                )
              : t(
                  "سجل حساباً لعرض سيارتك الممولة ومتابعة حالة المراجعة.",
                  "Register to list your financed vehicle and track approval status."
                )}
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-brand-light border border-brand-border/60 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === "login"
                ? "bg-white text-brand-dark shadow-xs"
                : "text-brand-dark/60 hover:text-brand-dark"
            }`}
          >
            {t("تسجيل الدخول", "Sign In")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              mode === "register"
                ? "bg-white text-brand-dark shadow-xs"
                : "text-brand-dark/60 hover:text-brand-dark"
            }`}
          >
            {t("حساب جديد", "Register")}
          </button>
        </div>

        {infoMsg && (
          <div className="mb-5 rounded-2xl bg-green-50 border border-green-200 p-3.5 text-xs text-green-800 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-5 rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1.5">
                {t("الاسم الكامل", "Full Name")}
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={submitting}
                  placeholder={t("مثال: أحمد محمود", "e.g. Ahmed Mahmoud")}
                  className="w-full h-11 px-4 ps-10 rounded-xl border border-brand-border bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue"
                />
                <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-brand-dark/40">
                  <User className="w-4 h-4" />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-brand-dark mb-1.5">
              {t("البريد الإلكتروني", "Email Address")}
            </label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                placeholder="name@example.com"
                dir="ltr"
                className="w-full h-11 px-4 ps-10 rounded-xl border border-brand-border bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue"
              />
              <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-brand-dark/40">
                <Mail className="w-4 h-4" />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-brand-dark mb-1.5">
              {t("كلمة المرور", "Password")}
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                placeholder="••••••••"
                dir="ltr"
                className="w-full h-11 px-4 ps-10 pe-10 rounded-xl border border-brand-border bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue"
              />
              <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-brand-dark/40">
                <Lock className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                tabIndex={-1}
                className="absolute inset-y-0 end-0 flex items-center pe-3 text-brand-dark/40 hover:text-brand-dark"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {mode === "register" && (
            <div>
              <label className="block text-xs font-bold text-brand-dark mb-1.5">
                {t("تأكيد كلمة المرور", "Confirm Password")}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={submitting}
                  placeholder="••••••••"
                  dir="ltr"
                  className="w-full h-11 px-4 ps-10 rounded-xl border border-brand-border bg-white text-sm text-brand-dark focus:outline-none focus:ring-2 focus:ring-brand-blue/30 focus:border-brand-blue"
                />
                <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-brand-dark/40">
                  <Lock className="w-4 h-4" />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 mt-2 rounded-xl bg-brand-blue text-white font-bold text-sm shadow-md hover:bg-blue-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {mode === "login"
                    ? t("جارٍ تسجيل الدخول...", "Signing in...")
                    : t("جارٍ إنشاء الحساب...", "Creating account...")}
                </span>
              </>
            ) : mode === "login" ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>{t("تسجيل الدخول", "Sign In")}</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>{t("إنشاء الحساب", "Create Account")}</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-brand-border/60 text-center text-xs text-brand-dark/60">
          <Link href="/cars" className="text-brand-blue font-semibold hover:underline">
            {t("أو تصفح السيارات المتاحة بدون تسجيل", "Or browse marketplace without signing in")}
          </Link>
        </div>
      </div>
    </div>
  );
}
