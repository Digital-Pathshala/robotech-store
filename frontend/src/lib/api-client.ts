import { API_URL } from "./auth-client";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("robotech_token");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    details?: { fieldErrors?: Record<string, string[] | undefined> };
  };
  if (!res.ok) {
    const firstFieldError = data.details?.fieldErrors
      ? Object.entries(data.details.fieldErrors).find(([, msgs]) => msgs && msgs.length > 0)
      : undefined;
    const message = firstFieldError
      ? `${firstFieldError[0]}: ${firstFieldError[1]![0]}`
      : data.error || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export const MAX_WEBP_BYTES = 4 * 1024 * 1024; // 4 MB
export const ALLOWED_IMAGE_TYPES = [
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/avif",
  "image/bmp",
  "image/tiff",
];

export async function uploadWebpFile(
  file: File,
  folder:
    | "components"
    | "categories"
    | "qr"
    | "social"
    | "institutes"
    | "avatars"
    | "paymentScreenshots"
    | "general"
): Promise<{ publicUrl: string; path: string; bucket: string }> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    throw new ApiError(
      `"${file.name}" is not a supported image format. Allowed: JPG, PNG, WebP, GIF, AVIF, BMP, TIFF.`,
      400
    );
  }
  if (file.size > MAX_WEBP_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    throw new ApiError(
      `"${file.name}" is ${sizeMb} MB. The maximum allowed image size is 4 MB.`,
      400
    );
  }
  const form = new FormData();
  form.append("file", file);
  form.append("folder", folder);
  return apiFetch<{ publicUrl: string; path: string; bucket: string }>("/catalog/upload/webp", {
    method: "POST",
    body: form,
  });
}
