export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: "ADMIN" | "CUSTOMER";
  discoverySource?: string[];
}

export function saveSession(token: string, user: SessionUser) {
  if (typeof window === "undefined") return;
  localStorage.setItem("robotech_token", token);
  localStorage.setItem("robotech_user", JSON.stringify(user));
}

export function getSessionUser(): SessionUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("robotech_user");
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("robotech_token");
  localStorage.removeItem("robotech_user");
}
