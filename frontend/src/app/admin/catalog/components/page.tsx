"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { BulkDeleteMenu } from "@/components/BulkDeleteMenu";
import { RichTextEditor } from "@/components/RichTextEditor";
import { Spinner } from "@/components/Spinner";
import { formatRs } from "@/lib/catalog-data";

interface TierRow {
  minQty: string;
  maxQty: string;
  price: string;
}

interface SpecRow {
  key: string;
  value: string;
}

interface ApiProduct {
  id: string;
  name: string;
  type: string;
  price: string | number;
  stockQuantity: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  category: { id: string; name: string };
}

interface ApiCategory {
  id: string;
  name: string;
}

export default function AdminComponentsPage() {
  const { showToast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<ApiProduct | null>(null);
  const [bulkDeleteMode, setBulkDeleteMode] = useState<"specific" | "all" | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"list" | "add">("list");
  const [rows, setRows] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [stockQuantity, setStockQuantity] = useState("");
  const [sku, setSku] = useState("");
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [specKey, setSpecKey] = useState("");
  const [specVal, setSpecVal] = useState("");
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [error, setError] = useState("");
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);

  const loadData = () => {
    apiFetch<{ products: ApiProduct[] }>("/catalog/products?type=COMPONENT&includeInactive=true")
      .then((res) => setRows(res.products))
      .catch((err: Error) => setError(err.message));
    apiFetch<{ categories: ApiCategory[] }>("/catalog/categories")
      .then((res) => {
        setCategories(res.categories);
        if (res.categories.length && !categoryId) setCategoryId(res.categories[0].id);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const numericPrice = Number(price) || 0;
  const numericDiscount = Math.min(100, Math.max(0, Number(discount) || 0));
  const finalPrice = Math.round(numericPrice - (numericPrice * numericDiscount) / 100);

  const handleNameChange = (val: string) => {
    setName(val);
    setSlug(val.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  };

  const handlePublish = async (e: React.FormEvent, isActive = true) => {
    e.preventDefault();
    if (!categoryId) {
      showToast({
        type: "error",
        title: "Category Required",
        message: "Please create or select a category before saving a component.",
      });
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/catalog/products", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          name,
          slug,
          sku: sku || undefined,
          type: "COMPONENT",
          shortDescription: shortDescription || undefined,
          description: description || undefined,
          price: numericPrice,
          discountPercent: numericDiscount,
          stockQuantity: Number(stockQuantity) || 0,
          isActive,
          imageUrls: uploadedUrls.length > 0 ? uploadedUrls : undefined,
          specs: Object.fromEntries(specs.map((s) => [s.key, s.value])),
          bulkPrices: tiers
            .filter((t) => t.minQty && t.price)
            .map((t) => ({
              minQty: Number(t.minQty),
              maxQty: t.maxQty ? Number(t.maxQty) : null,
              unitPrice: Number(t.price),
            })),
        }),
      });
      showToast({
        type: "success",
        title: isActive ? "Component Published" : "Draft Saved",
        message: `"${name}" has been saved successfully.`,
      });
      setName("");
      setSlug("");
      setShortDescription("");
      setDescription("");
      setPrice("");
      setStockQuantity("");
      setSku("");
      setTiers([]);
      setSpecs([]);
      setUploadedUrls([]);
      loadData();
      setMode("list");
    } catch (err) {
      showToast({ type: "error", title: "Save Failed", message: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (mode === "add") {
    return (
      <div className="space-y-6 w-full page-enter">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Add Component</h1>
          <button
            type="button"
            onClick={() => setMode("list")}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-brand-navy hover:bg-slate-50"
          >
            &larr; Back to Components
          </button>
        </div>

        <form onSubmit={(e) => void handlePublish(e, true)} className="space-y-6 w-full">
          {/* Basic Info */}
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2.5">Basic Info</h2>
            <div className="rounded-xl border border-black bg-white overflow-hidden grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-black">
              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Name <span className="text-red-600">*</span>
                </label>
                <div className="p-4">
                  <input
                    required
                    placeholder="e.g., Arduino UNO R3"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Slug <span className="text-red-600">*</span>
                </label>
                <div className="p-4">
                  <input
                    required
                    placeholder="e.g., arduino-uno-r3"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Category <span className="text-red-600">*</span>
                </label>
                <div className="p-4">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Type
                </label>
                <div className="p-4">
                  <select className="rt-input w-full py-2.5 text-sm">
                    <option>Component</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Pricing and Stock */}
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2.5">Pricing and Stock</h2>
            <div className="rounded-xl border border-black bg-white overflow-hidden grid sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-black">
              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Price (Rs) <span className="text-red-600">*</span>
                </label>
                <div className="p-4">
                  <input
                    required
                    type="number"
                    min={0}
                    placeholder="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Discount %
                </label>
                <div className="p-4">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Final Price
                </label>
                <div className="p-4">
                  <div className="w-full px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-300 font-bold text-sm text-brand-navy">
                    {formatRs(finalPrice)}
                  </div>
                </div>
              </div>

              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  SKU
                </label>
                <div className="p-4">
                  <input
                    placeholder="SKU"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Media */}
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-2">Media</h2>
            <div className="rounded-xl border border-slate-300 bg-white p-5">
              <WebpImageUploader
                folder="components"
                value={uploadedUrls}
                onChange={setUploadedUrls}
                maxFiles={5}
              />
            </div>
          </div>

          {/* Quantity Tiers */}
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-2">Quantity Tiers</h2>
            <div className="rounded-xl border border-slate-300 bg-white p-4 space-y-3">
              {tiers.map((tier, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm">
                  <input
                    value={tier.minQty}
                    onChange={(e) => setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, minQty: e.target.value } : t)))}
                    placeholder="Min qty"
                    className="rt-input"
                  />
                  <input
                    value={tier.maxQty}
                    onChange={(e) => setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, maxQty: e.target.value } : t)))}
                    placeholder="Max qty"
                    className="rt-input"
                  />
                  <input
                    value={tier.price}
                    onChange={(e) => setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, price: e.target.value } : t)))}
                    placeholder="Price per unit"
                    className="rt-input"
                  />
                  <button
                    type="button"
                    onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setTiers((prev) => [...prev, { minQty: "", maxQty: "", price: "" }])}
                className="px-3.5 py-2 rounded-lg border border-black bg-white text-xs font-semibold hover:bg-slate-50"
              >
                + Add tier
              </button>
            </div>
          </div>

          {/* Short Description (TipTap) */}
          <div>
            <RichTextEditor
              label="Short Description"
              required
              value={shortDescription}
              onChange={setShortDescription}
              minHeight="120px"
            />
          </div>

          {/* Full Description (TipTap) */}
          <div>
            <RichTextEditor
              label="Full Description"
              required
              value={description}
              onChange={setDescription}
              minHeight="240px"
            />
          </div>

          {/* Specs */}
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-2">Specs</h2>
            <div className="rounded-xl border border-slate-300 bg-white p-4 space-y-3">
              <div className="grid sm:grid-cols-3 gap-2 text-sm">
                <input
                  value={specKey}
                  onChange={(e) => setSpecKey(e.target.value)}
                  placeholder="Key (e.g. Voltage)"
                  className="rt-input"
                />
                <input
                  value={specVal}
                  onChange={(e) => setSpecVal(e.target.value)}
                  placeholder="Value (e.g. 5V)"
                  className="rt-input"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!specKey || !specVal) return;
                    setSpecs((prev) => [...prev, { key: specKey, value: specVal }]);
                    setSpecKey("");
                    setSpecVal("");
                  }}
                  className="px-4 py-2 rounded-lg border border-black bg-white text-xs font-semibold hover:bg-slate-50"
                >
                  Add spec
                </button>
              </div>
              {specs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {specs.map((s, idx) => (
                    <span key={idx} className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-brand-primary font-medium">
                      {s.key}: {s.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Others */}
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-2.5">Others</h2>
            <div className="rounded-xl border border-black bg-white overflow-hidden">
              <div className="flex flex-col">
                <label className="px-4 py-3 text-sm font-bold bg-[#ffc83d] border-b border-black text-black">
                  Stock Quantity
                </label>
                <div className="p-4">
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="rt-input w-full py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" disabled={saving} onClick={() => setMode("list")} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold disabled:opacity-50">
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={(e) => void handlePublish(e, false)} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50">
              {saving ? <Spinner size="sm" /> : null}
              Save as draft
            </button>
            <button type="submit" disabled={saving} className="rt-btn-primary text-xs py-2 inline-flex items-center gap-1.5 disabled:opacity-50">
              {saving ? <Spinner size="sm" /> : null}
              {saving ? "Publishing..." : "Publish Component"}
            </button>
          </div>
        </form>

        {saving && (
          <div className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xl px-6 py-5 flex items-center gap-3">
              <Spinner size="lg" />
              <span className="text-sm font-semibold text-brand-navy">Saving component...</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  const filtered = rows.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">All Components</h1>
        <button type="button" onClick={() => setMode("add")} className="rt-btn-primary">
          + Add Component
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search components..." className="rt-input w-64" />
          <select className="rt-input text-slate-600"><option>All Types</option></select>
          <select className="rt-input text-slate-600"><option>All Status</option></select>
        </div>
        <BulkDeleteMenu
          selectedCount={selectedIds.length}
          totalCount={filtered.length}
          onDeleteSpecific={() => setBulkDeleteMode("specific")}
          onDeleteAll={() => setBulkDeleteMode("all")}
        />
      </div>

      {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>}

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-10 text-center">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={filtered.length > 0 && selectedIds.length === filtered.length}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? filtered.map((p) => p.id) : [])
                  }
                />
              </th>
              <th className="w-16">S.N</th>
              <th>Component</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th>Updated At</th>
              <th>Created At</th>
              <th className="w-44 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((item, idx) => (
                <tr key={item.id}>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      aria-label={`Select ${item.name}`}
                      checked={selectedIds.includes(item.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? [...prev, item.id]
                            : prev.filter((id) => id !== item.id)
                        )
                      }
                    />
                  </td>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td>
                    <p className="font-semibold text-brand-navy">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.type}</p>
                  </td>
                  <td className="text-slate-700">{item.category.name}</td>
                  <td className="font-semibold text-brand-navy">{formatRs(Number(item.price))}</td>
                  <td>{item.stockQuantity}</td>
                  <td>
                    <span className={item.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {item.isActive ? "Active" : "Draft"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-600">
                    {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : "-"}
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-600">
                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "-"}
                  </td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          showToast({
                            type: "success",
                            title: item.name,
                            message: `${item.category.name} • ${formatRs(Number(item.price))} • Stock: ${item.stockQuantity}`,
                          });
                        }}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setName(item.name);
                          setCategoryId(item.category.id);
                          setPrice(String(item.price));
                          setStockQuantity(String(item.stockQuantity));
                          setMode("add");
                        }}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">No components found.</td></tr>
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
              await apiFetch(`/catalog/products/${deleteTarget.id}`, { method: "DELETE" });
              setRows((prev) => prev.filter((p) => p.id !== deleteTarget.id));
              showToast({
                type: "success",
                title: "Success",
                message: `"${deleteTarget.name}" deleted successfully`,
              });
              setDeleteTarget(null);
            } catch (err) {
              showToast({
                type: "error",
                title: "Delete Failed",
                message: (err as Error).message,
              });
            } finally {
              setDeleting(false);
            }
          }}
        />
      )}
      {bulkDeleteMode && (
        <ConfirmDeleteModal
          label={
            bulkDeleteMode === "all"
              ? `All ${filtered.length} components`
              : `${selectedIds.length} selected component(s)`
          }
          busy={deleting}
          onCancel={() => setBulkDeleteMode(null)}
          onConfirm={async () => {
            const idsToDelete =
              bulkDeleteMode === "all" ? filtered.map((p) => p.id) : selectedIds;
            setDeleting(true);
            try {
              await Promise.all(
                idsToDelete.map((id) => apiFetch(`/catalog/products/${id}`, { method: "DELETE" }))
              );
              setRows((prev) => prev.filter((p) => !idsToDelete.includes(p.id)));
              setSelectedIds([]);
              showToast({
                type: "success",
                title: "Success",
                message: `${idsToDelete.length} component(s) deleted successfully`,
              });
              setBulkDeleteMode(null);
            } catch (err) {
              showToast({
                type: "error",
                title: "Delete Failed",
                message: (err as Error).message,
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
