"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy, Eye, EyeOff, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/Spinner";

interface FieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

function generateStrongPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#$%&*!";
  const all = upper + lower + digits + symbols;

  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);

  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  // Shuffle using Fisher-Yates
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export default function AddCustomerPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [school, setSchool] = useState("");
  const [avatars, setAvatars] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const handleGenerate = () => {
    const next = generateStrongPassword(12);
    setPassword(next);
    setConfirmPassword(next);
    setShowPassword(true);
    setCopied(false);
    setFieldErrors((prev) => ({ ...prev, password: undefined, confirmPassword: undefined }));
  };

  const handleCopy = async () => {
    if (!password) return;
    await navigator.clipboard.writeText(password).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const validate = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!fullName.trim()) {
      errs.fullName = "Please enter the customer's full name.";
    } else if (fullName.trim().length < 2) {
      errs.fullName = "Full name must be at least 2 characters.";
    }
    if (!email.trim()) {
      errs.email = "Please enter an email address.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "Please enter a valid email address.";
    }
    if (!password) {
      errs.password = "Please enter or auto-generate a password.";
    } else if (password.length < 8) {
      errs.password = "Password must be at least 8 characters.";
    }
    if (confirmPassword && confirmPassword !== password) {
      errs.confirmPassword = "Passwords do not match.";
    }
    return errs;
  };

  const clearFieldError = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    const createdName = fullName.trim();
    const createdEmail = email.trim();
    setFieldErrors({});
    setSubmitting(true);
    try {
      await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({
          fullName: createdName,
          email: createdEmail,
          password,
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          school: school.trim() || undefined,
        }),
      });
      showToast({
        type: "success",
        title: "Customer Added",
        message: `${createdName}'s account has been created successfully.`,
      });
      router.push("/admin/users");
    } catch (err) {
      const msg = (err as Error).message || "Unable to create customer. Please try again.";
      showToast({ type: "error", title: "Could Not Add Customer", message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError?: boolean) =>
    `w-full px-3 py-2 rounded-xl bg-brand-bg border outline-none transition-colors ${
      hasError
        ? "border-red-400 focus:border-red-500"
        : "border-slate-200 focus:border-brand-primary"
    }`;

  return (
    <div className="space-y-5 page-enter">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-black">Add Customer</h1>
        <Link
          href="/admin/users"
          className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-black hover:bg-slate-50"
        >
          Back to list
        </Link>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="space-y-6 w-full"
      >
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Account Info
          </h2>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearFieldError("fullName");
                }}
                placeholder="Customer full name"
                className={inputClass(Boolean(fieldErrors.fullName))}
              />
              {fieldErrors.fullName && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.fullName}</p>
              )}
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError("email");
                }}
                placeholder="customer@email.com"
                className={inputClass(Boolean(fieldErrors.email))}
              />
              {fieldErrors.email && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600">Password</label>
                <div className="flex items-center gap-2">
                  {password && (
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-brand-navy"
                    >
                      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerate}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-primary hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Auto-generate
                  </button>
                </div>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError("password");
                  }}
                  placeholder="Minimum 8 characters"
                  className={`${inputClass(Boolean(fieldErrors.password))} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.password}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Confirm Password</label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearFieldError("confirmPassword");
                }}
                placeholder="Re-enter password"
                className={inputClass(Boolean(fieldErrors.confirmPassword))}
              />
              {fieldErrors.confirmPassword && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.confirmPassword}</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Optional Details
          </h2>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Phone Number</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className={inputClass(false)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">School / Institute</label>
              <input
                value={school}
                onChange={(e) => setSchool(e.target.value)}
                placeholder="School or college name"
                className={inputClass(false)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-slate-600 block mb-1">Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Delivery address"
                className={inputClass(false)}
              />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Profile Photo (.webp only)
          </h2>
          <WebpImageUploader folder="avatars" value={avatars} onChange={setAvatars} maxFiles={1} />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Link href="/admin/users" className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 min-w-[116px] inline-flex items-center justify-center"
          >
            {submitting ? <Spinner size="sm" /> : "Add Customer"}
          </button>
        </div>
      </form>
    </div>
  );
}
