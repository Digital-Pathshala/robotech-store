"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

interface TrashRow {
  id: string;
  entityType: string;
  entityId: string;
  label: string;
  deletedAt: string;
  expiresAt: string;
  daysRemaining: number;
}

export default function AdminTrashPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<TrashRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<TrashRow | null>(null);
  const [busy, setBusy] = useState(false);

  const loadTrash = () => {
    setLoading(true);
    apiFetch<{ items: TrashRow[] }>("/trash")
      .then((res) => setItems(res.items))
      .catch((err: Error) => {
        showToast({ type: "error", title: "Load Failed", message: err.message });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTrash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRestore = async (item: TrashRow) => {
    setBusy(true);
    try {
      await apiFetch(`/trash/${item.id}/restore`, { method: "POST" });
      showToast({
        type: "success",
        title: "Item Restored",
        message: `"${item.label}" recovered successfully.`,
      });
      loadTrash();
    } catch (err) {
      showToast({ type: "error", title: "Restore Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!confirmDeleteItem) return;
    setBusy(true);
    try {
      await apiFetch(`/trash/${confirmDeleteItem.id}`, { method: "DELETE" });
      showToast({
        type: "success",
        title: "Deleted Permanently",
        message: `"${confirmDeleteItem.label}" permanently deleted.`,
      });
      setConfirmDeleteItem(null);
      loadTrash();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 page-enter">
      <div>
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Trash</h1>
        <p className="text-sm text-slate-600 mt-1">
          Items removed from the admin panel are kept here for 30 days. You can recover them anytime within 30 days, or use <strong>Delete</strong> to remove them permanently.
        </p>
      </div>

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Item</th>
              <th>Type</th>
              <th>Deleted At</th>
              <th>Auto-Delete In</th>
              <th className="w-56 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="py-10 text-center text-sm text-slate-400">Loading trash...</td></tr>
            ) : items.length > 0 ? (
              items.map((item, idx) => (
                <tr key={item.id}>
                  <td className="font-medium">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{item.label}</td>
                  <td>
                    <span className="rt-badge-outline uppercase">{item.entityType}</span>
                  </td>
                  <td>{new Date(item.deletedAt).toLocaleString()}</td>
                  <td>
                    <span className={item.daysRemaining <= 5 ? "rt-badge-outline !border-red-300 !text-red-600" : "rt-badge-solid"}>
                      {item.daysRemaining} days left
                    </span>
                  </td>
                  <td className="text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRestore(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-xs font-semibold text-brand-primary hover:bg-blue-100 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" /> Recover
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteItem(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 text-xs font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                  No deleted items found. Anything you delete from the admin panel will appear here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Permanent Delete Dialog */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-brand-navy">Delete Permanently?</h3>
                  <p className="text-xs text-slate-500">
                    <strong>{confirmDeleteItem.label}</strong> ({confirmDeleteItem.entityType})
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setConfirmDeleteItem(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              This action <strong>cannot be undone</strong>. The item will be erased permanently.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteItem(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="button" disabled={busy} onClick={() => void handlePermanentDelete()} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50">
                {busy ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
