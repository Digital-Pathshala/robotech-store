"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export default function AdminCategoriesPage() {
  const { showToast } = useToast();
  const [mode, setMode] = useState<"list" | "add">("list");
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [iconUrls, setIconUrls] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [err, setErr] = useState("");
  const [saveMsg, setSaveMsg] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = () => {
    apiFetch<{ categories: CategoryRow[] }>("/catalog/categories")
      .then((res) => setRows(res.categories))
      .catch((error: Error) => setErr(error.message));
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg("");
    setErr("");
    try {
      await apiFetch("/catalog/categories", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          iconUrl: iconUrls[0] || undefined,
          description: description || undefined,
          displayOrder: Number(displayOrder) || 0,
          isActive,
        }),
      });
      setSaveMsg("Category saved successfully.");
      setName("");
      setSlug("");
      setIconUrls([]);
      setDescription("");
      loadCategories();
      setMode("list");
    } catch (error) {
      setErr((error as Error).message);
    }
  };

  if (mode === "add") {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl font-bold text-brand-navy">Add Category</h1>
          <button type="button" onClick={() => setMode("list")} className="px-4 py-1.5 rounded-xl border border-slate-200 bg-brand-surface text-xs font-semibold">
            Back to list
          </button>
        </div>

        <form onSubmit={handleSave} className="bg-brand-surface rounded-xl border border-slate-200 shadow-sm p-6 space-y-4 max-w-xl">
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Name</label>
              <input required placeholder="Category name" value={name} onChange={(e) => { setName(e.target.value); setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-")); }} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Slug</label>
              <input required placeholder="category-slug" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Icon / Image (.webp only)
            </h2>
            <WebpImageUploader
              folder="categories"
              value={iconUrls}
              onChange={setIconUrls}
              maxFiles={1}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">Description (optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 text-sm" />
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Display order</label>
              <input type="number" min={0} value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Status</label>
              <select value={isActive ? "Active" : "Inactive"} onChange={(e) => setIsActive(e.target.value === "Active")} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>
          </div>

          {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{err}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setMode("list")} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700">Save category</button>
          </div>
        </form>
      </div>
    );
  }

  const filtered = rows.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Categories</h1>
        <button type="button" onClick={() => setMode("add")} className="rt-btn-primary">
          + Add Category
        </button>
      </div>

      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories..." className="rt-input w-64" />

      {err && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{err}</p>}
      {saveMsg && <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">{saveMsg}</p>}

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Category</th>
              <th>Slug</th>
              <th>Status</th>
              <th className="w-44 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((c, idx) => (
                <tr key={c.id}>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{c.name}</td>
                  <td className="text-slate-600">{c.slug}</td>
                  <td>
                    <span className={c.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          showToast({
                            type: "success",
                            title: c.name,
                            message: `Slug: ${c.slug} (${c.isActive ? "Active" : "Inactive"})`,
                          });
                        }}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setName(c.name);
                          setSlug(c.slug);
                          setIsActive(c.isActive);
                          setMode("add");
                        }}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={5} className="py-10 text-center text-sm text-slate-400">No categories found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {deleteTarget && (
        <ConfirmDeleteModal
          label={deleteTarget.name}
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await apiFetch(`/catalog/categories/${deleteTarget.id}`, { method: "DELETE" });
              setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
              showToast({
                type: "success",
                title: "Success",
                message: `"${deleteTarget.name}" deleted successfully`,
              });
              setDeleteTarget(null);
            } catch (error) {
              showToast({
                type: "error",
                title: "Delete Failed",
                message: (error as Error).message,
              });
            } finally {
              setDeleting(false);
            }
          }}
        />
      )}
    </div>
  );
}
