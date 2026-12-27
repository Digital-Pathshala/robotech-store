"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getAuthToken } from "@/lib/api-client";
import { clearSession, getSessionUser, saveSession, type SessionUser } from "@/lib/auth-client";

const AUTH_CACHE_TTL_MS = 60_000;
let lastVerifiedToken = "";
let lastVerifiedAt = 0;

function isValidRole(role: unknown): role is "ADMIN" | "CUSTOMER" {
  return role === "ADMIN" || role === "CUSTOMER";
}

export function RequireRole({
  allowedRole,
  children,
}: {
  allowedRole: "ADMIN" | "CUSTOMER";
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "allowed" | "redirecting">("checking");

  useEffect(() => {
    let active = true;

    const redirectToLogin = () => {
      if (!active) return;
      lastVerifiedToken = "";
      lastVerifiedAt = 0;
      clearSession();
      setStatus("redirecting");
      router.replace("/login");
    };

    const verify = async () => {
      const token = getAuthToken();
      const localUser = getSessionUser();

      if (!token || !localUser || !isValidRole(localUser.role)) {
        redirectToLogin();
        return;
      }

      if (localUser.role !== allowedRole) {
        if (!active) return;
        setStatus("redirecting");
        router.replace(localUser.role === "ADMIN" ? "/admin" : "/dashboard");
        return;
      }

      // Render immediately for crisp localhost/SPA navigation
      if (active) setStatus("allowed");

      // Skip redundant network hit if verified within the last 60s
      if (token === lastVerifiedToken && Date.now() - lastVerifiedAt < AUTH_CACHE_TTL_MS) {
        return;
      }

      try {
        const res = await apiFetch<{ user: SessionUser }>("/auth/me");
        if (!active) return;

        if (!res.user || !isValidRole(res.user.role)) {
          redirectToLogin();
          return;
        }

        lastVerifiedToken = token;
        lastVerifiedAt = Date.now();
        saveSession(token, res.user);

        if (res.user.role !== allowedRole) {
          setStatus("redirecting");
          router.replace(res.user.role === "ADMIN" ? "/admin" : "/dashboard");
        }
      } catch {
        // Still fail-closed: any auth/server failure clears session and redirects to /login
        redirectToLogin();
      }
    };

    void verify();
    return () => {
      active = false;
    };
  }, [allowedRole, router]);

  if (status !== "allowed") {
    return (
      <div className="min-h-screen bg-brand-bg flex items-center justify-center p-6">
        <div className="bg-brand-surface border border-slate-200 rounded-xl px-6 py-4 text-sm font-medium text-slate-600 shadow-sm">
          {status === "redirecting" ? "Redirecting..." : "Loading workspace..."}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
