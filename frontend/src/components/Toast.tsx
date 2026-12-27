"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface ToastData {
  type: "success" | "error";
  title: string;
  message: string;
}

interface ToastContextValue {
  showToast: (toast: ToastData) => void;
  hideToast: () => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
  hideToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({
  children,
  durationMs = 3000,
}: {
  children: React.ReactNode;
  durationMs?: number;
}) {
  const [toast, setToast] = useState<ToastData | null>(null);

  const showToast = useCallback((next: ToastData) => {
    setToast(next);
  }, []);

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      <Toast toast={toast} onClose={hideToast} durationMs={durationMs} />
    </ToastContext.Provider>
  );
}

export function Toast({
  toast,
  onClose,
  durationMs = 3000,
}: {
  toast: ToastData | null;
  onClose: () => void;
  durationMs?: number;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onClose();
    }, durationMs);
    return () => clearTimeout(timer);
  }, [toast, onClose, durationMs]);

  if (!toast) return null;

  const isSuccess = toast.type === "success";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-5 right-5 z-[100] w-full max-w-sm rounded-xl border bg-white shadow-lg p-4 flex items-start gap-3 page-enter ${
        isSuccess ? "border-emerald-200" : "border-red-200"
      }`}
    >
      <span
        className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
          isSuccess ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
        }`}
      >
        {isSuccess ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-black">{toast.title}</p>
        <p className="text-xs font-bold text-black mt-0.5">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close notification"
        className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
