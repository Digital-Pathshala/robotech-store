"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";

interface InstituteRow {
  id: string;
  name: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  isActive: boolean;
}

export default function TrustedInstitutesCmsPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState<InstituteRow[]>([]);
  const [name, setName] = useState("");
  const [viewItem, setViewItem] = useState<InstituteRow | null>(null);
  const [editItem, setEditItem] = useState<InstituteRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editActive, setEditActive] = useState(true);
  const [saving, setSaving] = useState(false);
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
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await apiFetch("/cms/trusted-institutes", {
        method: "POST",
        body: JSON.stringify({ name: trimmed, isActive: true, displayOrder: rows.length }),
      });
      setName("");
      showToast({
        type: "success",
        title: "Success",
        message: `"${trimmed}" added successfully`,
      });
      load();
    } catch (error) {
      showToast({ type: "error", title: "Add Failed", message: (error as Error).message });
    }
  };

  const openEdit = (row: InstituteRow) => {
    setEditItem(row);
    setEditName(row.name);
    setEditActive(row.isActive);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    try {
      await apiFetch(`/cms/trusted-institutes/${editItem.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName.trim(), isActive: editActive }),
      });
      setRows((prev) =>
        prev.map((r) =>
          r.id === editItem.id ? { ...r, name: editName.trim(), isActive: editActive } : r
        )
      );
      showToast({
        type: "success",
        title: "Success",
        message: `"${editName.trim()}" updated successfully`,
      });
      setEditItem(null);
    } catch (error) {
      showToast({ type: "error", title: "Update Failed", message: (error as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteItem) return;
    try {
      await apiFetch(`/cms/trusted-institutes/${deleteItem.id}`, { method: "DELETE" });
      setRows((prev) => prev.filter((r) => r.id !== deleteItem.id));
      showToast({
        type: "success",
        title: "Success",
        message: `"${deleteItem.name}" deleted successfully`,
      });
      setDeleteItem(null);
    } catch (error) {
      showToast({ type: "error", title: "Delete Failed", message: (error as Error).message });
    }
  };

  if (editItem) {
    return (
      <div className="space-y-5 page-enter max-w-xl">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Edit School Partner</h1>
          <button
            type="button"
            onClick={() => setEditItem(null)}
            className="px-4 py-2 rounded-lg border border-black bg-white text-xs font-semibold"
          >
            Back to list
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveEdit(e)} className="bg-white rounded-xl border border-black p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Institute Name</label>
            <input
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="rt-input w-full"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={editActive}
              onChange={(e) => setEditActive(e.target.checked)}
            />
            Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditItem(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rt-btn-primary text-xs py-2">
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5 page-enter">
      <h1 className="text-3xl font-bold text-brand-navy tracking-tight">School Partners</h1>

      <form onSubmit={handleAdd} className="flex gap-2.5 max-w-md text-sm">
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Institute name..."
          className="rt-input flex-1"
        />
        <button type="submit" className="rt-btn-primary text-xs py-2">
          + Add
        </button>
      </form>

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Institute Name</th>
              <th>Status</th>
              <th className="w-44 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((row, idx) => (
                <tr key={row.id}>
                  <td className="font-medium">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{row.name}</td>
                  <td>
                    <span className={row.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {row.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setViewItem(row)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteItem(row)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="py-10 text-center text-sm text-slate-400">
                  No school partners yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {viewItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-brand-navy">School Partner Details</h3>
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-semibold">Name:</span> {viewItem.name}
              </p>
              <p>
                <span className="font-semibold">Status:</span>{" "}
                {viewItem.isActive ? "Active" : "Inactive"}
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setViewItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteItem && (
        <ConfirmDeleteModal
          label={deleteItem.name}
          onCancel={() => setDeleteItem(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}
