"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { User, Session, AuthError } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { apiClient } from "@/lib/api/client";

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  token: string | null;
  role: string | null;
  isAdmin: boolean;
  isLoading: boolean;
  authError: string | null;
  login: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; role?: string | null; error?: string }>;
  register: (
    email: string,
    password: string,
    fullName?: string
  ) => Promise<{
    success: boolean;
    needsConfirmation?: boolean;
    role?: string | null;
    error?: string;
  }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function translateAuthError(err: AuthError | Error | null): string {
  if (!err) return "";
  const msg = (err.message || "").toLowerCase();

  if (
    msg.includes("invalid login credentials") ||
    msg.includes("invalid_credentials")
  ) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق وإعادة المحاولة.";
  }
  if (
    msg.includes("email not confirmed") ||
    msg.includes("email_not_confirmed")
  ) {
    return "البريد الإلكتروني غير مؤكد بعد. يرجى مراجعة بريدك الإلكتروني لتأكيد الحساب.";
  }
  if (
    msg.includes("user already registered") ||
    msg.includes("already registered")
  ) {
    return "هذا البريد الإلكتروني مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.";
  }
  if (msg.includes("password") && msg.includes("at least")) {
    return "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.";
  }
  if (msg.includes("too many requests") || msg.includes("rate limit")) {
    return "تم إجراء عدد كبير جداً من المحاولات. يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.";
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return "تعذر الاتصال بخدمة التحقق من الهوية. يرجى التأكد من اتصال الإنترنت.";
  }

  return err.message || "حدث خطأ غير متوقع أثناء المصادقة.";
}

async function fetchAuthoritativeRole(accessToken: string): Promise<string | null> {
  if (!accessToken) return null;
  const apiBase =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
    "http://localhost:8000/api/v1";

  try {
    const res = await fetch(`${apiBase}/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (res.ok) {
      const body = await res.json();
      const detectedRole = body?.role ? String(body.role).toLowerCase() : null;
      return body?.is_admin ? "admin" : detectedRole;
    }

    return null;
  } catch (err: any) {
    console.warn("[Auth] Failed to fetch role from /auth/me:", err?.message ?? err);
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const supabase = getSupabaseBrowserClient();

  const applySession = useCallback(async (activeSession: Session | null) => {
    if (!activeSession || !activeSession.user) {
      setSession(null);
      setUser(null);
      setToken(null);
      setRole(null);
      return null;
    }

    setSession(activeSession);
    setUser(activeSession.user);
    setToken(activeSession.access_token);

    const detectedRole = await fetchAuthoritativeRole(activeSession.access_token);
    setRole(detectedRole || "seller");
    return detectedRole || "seller";
  }, []);

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (mounted) {
          await applySession(data.session ?? null);
        }
      } catch (err: any) {
        console.error("[Auth] Initialization error:", err);
        if (mounted) {
          setAuthError(translateAuthError(err));
          await applySession(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (!mounted) return;
      if (event === "SIGNED_OUT" || !newSession) {
        await applySession(null);
        setIsLoading(false);
      } else {
        await applySession(newSession);
        setIsLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, applySession]);

  const login = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; role?: string | null; error?: string }> => {
    setAuthError(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const translated = translateAuthError(error);
        setAuthError(translated);
        return { success: false, error: translated };
      }

      if (data.session && data.user) {
        const detectedRole = await applySession(data.session);
        return { success: true, role: detectedRole };
      }

      return { success: false, error: "تعذر استلام بيانات الجلسة." };
    } catch (err: any) {
      const translated = translateAuthError(err);
      setAuthError(translated);
      return { success: false, error: translated };
    }
  };

  const register = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{
    success: boolean;
    needsConfirmation?: boolean;
    role?: string | null;
    error?: string;
  }> => {
    setAuthError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (fullName || "").trim();

    try {
      // Create confirmed user via backend Admin API (no confirmation email / SMTP rate limit)
      await apiClient.post("/auth/register", {
        full_name: cleanName || cleanEmail.split("@")[0],
        email: cleanEmail,
        password,
      });

      // Immediately establish a persistent Supabase Auth session
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        const translated = translateAuthError(error);
        setAuthError(translated);
        return { success: false, error: translated };
      }

      if (data.session && data.user) {
        const detectedRole = await applySession(data.session);
        return {
          success: true,
          needsConfirmation: false,
          role: detectedRole,
        };
      }

      return { success: false, error: "تعذر بدء الجلسة بعد إنشاء الحساب." };
    } catch (err: any) {
      const translated = translateAuthError(err);
      setAuthError(translated);
      return { success: false, error: translated };
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("[Auth] Sign out error:", err);
    } finally {
      await applySession(null);
      setAuthError(null);
      setIsLoading(false);
    }
  };

  const refreshProfile = useCallback(async () => {
    if (!token) return null;
    const detected = await fetchAuthoritativeRole(token);
    setRole(detected);
    return detected;
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        token,
        role,
        isAdmin: role === "admin",
        isLoading,
        authError,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
