"use client";

import { useEffect, useRef, useState } from "react";
import { CheckSquare, ChevronDown, Trash2 } from "lucide-react";

export function BulkDeleteMenu({
  selectedCount = 0,
  totalCount = 0,
  onDeleteSpecific,
  onDeleteAll,
}: {
  selectedCount?: number;
  totalCount?: number;
  onDeleteSpecific: () => void;
  onDeleteAll: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={menuRef} className="relative inline-block shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
      >
        <Trash2 className="h-4 w-4 text-red-500" />
        <span>Delete</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-40">
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={() => {
              setOpen(false);
              onDeleteSpecific();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-800 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-left"
          >
            <CheckSquare className="h-4 w-4 text-slate-600 shrink-0" />
            <span>Delete Specific{selectedCount > 0 ? ` (${selectedCount})` : ""}</span>
          </button>
          <button
            type="button"
            disabled={totalCount === 0}
            onClick={() => {
              setOpen(false);
              onDeleteAll();
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed text-left"
          >
            <Trash2 className="h-4 w-4 text-red-500 shrink-0" />
            <span>Delete All</span>
          </button>
        </div>
      )}
    </div>
  );
}
