"use client";

import { useAuth } from "@/context/AuthContext";
import { User, Session } from "@supabase/supabase-js";

export interface AdminAuthState {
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
  logout: () => Promise<void>;
}

/**
 * Thin adapter around the unified AuthContext for admin views.
 */
export function useAdminAuth(): AdminAuthState {
  const {
    user,
    session,
    token,
    role,
    isAdmin,
    isLoading,
    authError,
    login,
    logout,
  } = useAuth();

  return {
    user,
    session,
    token,
    role,
    isAdmin,
    isLoading,
    authError,
    login,
    logout,
  };
}
