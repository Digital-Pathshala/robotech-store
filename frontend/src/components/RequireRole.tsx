"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSessionUser } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { Spinner } from "@/components/Spinner";

type Role = "ADMIN" | "CUSTOMER";

export function RequireRole({
  allowedRole,
  children,
}: {
  allowedRole: Role;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"checking" | "allowed" | "redirecting">("checking");

  useEffect(() => {
    let active = true;
    const token = typeof window !== "undefined" ? localStorage.getItem("robotech_token") : null;
    const cachedUser = getSessionUser();

    if (!token || !cachedUser) {
      setStatus("redirecting");
      router.replace("/login");
      return;
    }

    if (cachedUser.role !== allowedRole) {
      setStatus("redirecting");
      router.replace(cachedUser.role === "ADMIN" ? "/admin" : "/dashboard");
      return;
    }

    setStatus("allowed");

    apiFetch<{ user: { role: Role } }>("/auth/me")
      .then((res) => {
        if (!active) return;
        if (res.user.role !== allowedRole) {
          setStatus("redirecting");
          router.replace(res.user.role === "ADMIN" ? "/admin" : "/dashboard");
        }
      })
      .catch(() => {
        // Keep current session on transient network errors
      });

    return () => {
      active = false;
    };
  }, [allowedRole, router]);

  if (status !== "allowed") {
    return (
      <div className="min-h-screen bg-brand-bg flex items-center justify-center p-6">
        <Spinner size="lg" />
      </div>
    );
  }

  return <>{children}</>;
}
