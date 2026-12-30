"use client";

import { useState } from "react";
import { X } from "lucide-react";

export function ConfirmDeleteModal({
  label,
  busy = false,
  onCancel,
  onConfirm,
}: {
  label: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  const canDelete = typed.trim().toLowerCase() === "delete" && !busy;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-brand-navy">Confirm Delete</h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-sm text-slate-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
          <strong>{label}</strong> will be moved to <strong>Trash</strong> and auto-removed after{" "}
          <strong>30 days</strong>.
        </p>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Type <span className="font-bold text-red-600">delete</span> to confirm
          </label>
          <input
            type="text"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="delete"
            className="rt-input w-full"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canDelete}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
          >
            {busy ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
