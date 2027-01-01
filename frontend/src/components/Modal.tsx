"use client";

import { X } from "lucide-react";
import { Spinner } from "@/components/Spinner";

export function Modal({
  title,
  onClose,
  children,
  maxWidthClass = "max-w-lg",
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  return (
    <div className="fixed inset-0 !mt-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className={`bg-white rounded-xl border border-slate-200 shadow-xl w-full ${maxWidthClass} p-6 space-y-4 max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-heading text-lg font-bold text-brand-navy">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-black"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDeleteModal({
  label,
  busy,
  onCancel,
  onConfirm,
}: {
  label: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title="Confirm Delete" onClose={onCancel} maxWidthClass="max-w-md">
      <div className="space-y-4 text-sm">
        <p className="text-slate-700">
          Are you sure you want to delete <strong>{label}</strong>? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50 inline-flex items-center justify-center min-w-[76px]"
          >
            {busy ? <Spinner size="sm" /> : "Delete"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
