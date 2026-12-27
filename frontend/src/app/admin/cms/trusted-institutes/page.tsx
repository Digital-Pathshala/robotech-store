"use client";

import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

interface InstituteRow {
  id: string;
  name: string;
  isActive: boolean;
}

export default function TrustedInstitutesCmsPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState<InstituteRow[]>([]);
  const [name, setName] = useState("");
  const [deleteItem, setDeleteItem] = useState<InstituteRow | null>(null);

  const load = () => {
    apiFetch<{ institutes: InstituteRow[] }>("/cms/overview")
      .then((res) => setRows(res.institutes))
      .catch((error: Error) => {
        showToast({ type: "error", title: "Load Failed", message: error.message });
      });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/cms/trusted-institutes", {
        method: "POST",
        body: JSON.stringify({ name, isActive: true, displayOrder: rows.length }),
      });
      setName("");
      showToast({
        type: "success",
        title: "Institute Added",
        message: `"${name}" has been added to trusted institutes.`,
      });
      load();
    } catch (error) {
      showToast({ type: "error", title: "Add Failed", message: (error as Error).message });
    }
  };

  const confirmDelete = async () => {
    if (!deleteItem) return;
    try {
      await apiFetch(`/cms/trusted-institutes/${deleteItem.id}`, { method: "DELETE" });
      showToast({
        type: "success",
        title: "Moved to Trash",
        message: `"${deleteItem.name}" moved to Trash (recoverable for 30 days).`,
      });
      setDeleteItem(null);
      load();
    } catch (error) {
      showToast({ type: "error", title: "Delete Failed", message: (error as Error).message });
    }
  };

  return (
    <div className="space-y-5 page-enter">
      <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Trusted Institutes</h1>

      <form onSubmit={handleAdd} className="flex gap-2.5 max-w-md text-sm">
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Institute name..." className="rt-input flex-1" />
        <button type="submit" className="rt-btn-primary text-xs py-2">+ Add</button>
      </form>

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Institute Name</th>
              <th>Status</th>
              <th className="w-28 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? rows.map((row, idx) => (
              <tr key={row.id}>
                <td className="font-medium">{idx + 1}</td>
                <td className="font-semibold text-brand-navy">{row.name}</td>
                <td>
                  <span className={row.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                    {row.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="text-center">
                  <button
                    type="button"
                    onClick={() => setDeleteItem(row)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-50 text-xs font-semibold text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </td>
              </tr>
            )) : (
              <tr><td colSpan={4} className="py-10 text-center text-sm text-slate-400">No trusted institutes yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {deleteItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-brand-navy">Move to Trash?</h3>
              <button type="button" onClick={() => setDeleteItem(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <strong>{deleteItem.name}</strong> will be moved to <strong>Trash</strong> and auto-removed after <strong>30 days</strong>.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteItem(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancel</button>
              <button type="button" onClick={() => void confirmDelete()} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700">Move to Trash</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
