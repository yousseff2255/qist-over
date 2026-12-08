import React, { Suspense } from "react";
import { AuthForm } from "@/features/auth/components/AuthForm";

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#FBFBFC] py-12 sm:py-20 px-4">
      <Suspense fallback={<div className="text-center py-20 text-xs">Loading...</div>}>
        <AuthForm initialMode="register" />
      </Suspense>
    </div>
  );
}
