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
      className="fixed bottom-5 right-5 z-[100] w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-xl px-4 py-3.5 flex items-center gap-3.5 page-enter"
    >
      <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
        <img
          src="/logo-robotech.webp"
          alt="Robotech"
          className="h-11 w-11 object-contain"
        />
        <span
          className={`absolute bottom-0 right-0 h-5 w-5 rounded-full flex items-center justify-center text-white border-2 border-white ${
            isSuccess ? "bg-emerald-500" : "bg-red-500"
          }`}
        >
          {isSuccess ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5" />
          )}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-slate-900">{toast.title}</p>
        <p className="text-sm text-slate-600 mt-0.5 leading-snug">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close notification"
        className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 shrink-0"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
