"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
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
  category: { id: string; name: string };
}

interface ApiCategory {
  id: string;
  name: string;
}

export default function AdminComponentsPage() {
  const { showToast } = useToast();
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
    }
  };

  if (mode === "add") {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl font-bold text-brand-navy">Add Component</h1>
          <button
            type="button"
            onClick={() => setMode("list")}
            className="px-4 py-1.5 rounded-xl border border-slate-200 bg-brand-surface text-xs font-semibold text-brand-navy hover:bg-slate-50"
          >
            Back to list
          </button>
        </div>

        <form onSubmit={(e) => void handlePublish(e, true)} className="bg-brand-surface rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Basic Info
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Name</label>
                <input required placeholder="Component name" value={name} onChange={(e) => handleNameChange(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Slug</label>
                <input required placeholder="component-slug" value={slug} onChange={(e) => setSlug(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Category</label>
                <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary">
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Type</label>
                <select className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none">
                  <option>Component</option>
                </select>
              </div>
            </div>
            <input placeholder="Short description" value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 text-sm outline-none focus:border-brand-primary" />
            <textarea rows={3} placeholder="Full description" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 text-sm outline-none focus:border-brand-primary" />
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Pricing and Stock
            </h2>
            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Price (Rs)</label>
                <input required type="number" min={0} placeholder="0" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Discount %</label>
                <input type="number" min={0} max={100} value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Final Price</label>
                <div className="w-full px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 font-semibold text-brand-navy">
                  {formatRs(finalPrice)}
                </div>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <input type="number" min={0} placeholder="Stock quantity" value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
              <input placeholder="SKU" value={sku} onChange={(e) => setSku(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Quantity Tiers
            </h2>
            {tiers.map((tier, idx) => (
              <div key={idx} className="grid grid-cols-4 gap-2 text-sm">
                <input value={tier.minQty} onChange={(e) => setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, minQty: e.target.value } : t)))} placeholder="Min qty" className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
                <input value={tier.maxQty} onChange={(e) => setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, maxQty: e.target.value } : t)))} placeholder="Max qty" className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
                <input value={tier.price} onChange={(e) => setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, price: e.target.value } : t)))} placeholder="Price per unit" className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
                <button type="button" onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))} className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50">
                  Remove
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setTiers((prev) => [...prev, { minQty: "", maxQty: "", price: "" }])} className="px-3 py-1.5 rounded-xl border border-brand-primary text-brand-primary text-xs font-semibold hover:bg-blue-50">
              + Add tier
            </button>
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Media (.webp only)
            </h2>
            <WebpImageUploader
              folder="components"
              value={uploadedUrls}
              onChange={setUploadedUrls}
              maxFiles={5}
            />
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Specs
            </h2>
            <div className="grid sm:grid-cols-3 gap-2 text-sm">
              <input value={specKey} onChange={(e) => setSpecKey(e.target.value)} placeholder="Key (e.g. Voltage)" className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
              <input value={specVal} onChange={(e) => setSpecVal(e.target.value)} placeholder="Value (e.g. 5V)" className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
              <button
                type="button"
                onClick={() => {
                  if (!specKey || !specVal) return;
                  setSpecs((prev) => [...prev, { key: specKey, value: specVal }]);
                  setSpecKey("");
                  setSpecVal("");
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-medium"
              >
                Add spec
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {specs.map((s, idx) => (
                <span key={idx} className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-brand-primary font-medium">
                  {s.key}: {s.value}
                </span>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setMode("list")} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
            <button type="button" onClick={(e) => void handlePublish(e, false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Save as draft</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700">Publish product</button>
          </div>
        </form>
      </div>
    );
  }

  const filtered = rows.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Products &amp; Components</h1>
        <button type="button" onClick={() => setMode("add")} className="rt-btn-primary">
          + Add Component
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search components..." className="rt-input w-64" />
        <select className="rt-input text-slate-600"><option>All Types</option></select>
        <select className="rt-input text-slate-600"><option>All Status</option></select>
      </div>

      {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>}

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Component</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th className="w-20 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((item, idx) => (
                <tr key={item.id}>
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
                  <td className="text-center text-slate-600 font-bold tracking-widest">•••</td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">No components found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
