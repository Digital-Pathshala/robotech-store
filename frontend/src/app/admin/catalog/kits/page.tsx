"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
import { formatRs } from "@/lib/catalog-data";

interface ApiCategory {
  id: string;
  name: string;
}

interface ApiProduct {
  id: string;
  name: string;
  type: "COMPONENT" | "KIT" | "PROJECT";
  price: string | number;
  stockQuantity: number;
  isActive: boolean;
  category: { id: string; name: string };
}

interface BundleRow {
  componentProductId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export default function AdminKitsPage() {
  const { showToast } = useToast();
  const [mode, setMode] = useState<"list" | "add">("list");
  const [kits, setKits] = useState<ApiProduct[]>([]);
  const [components, setComponents] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [composition, setComposition] = useState<"bundle" | "standalone">("bundle");
  const [name, setName] = useState("");
  const [type, setType] = useState<"PROJECT" | "KIT">("PROJECT");
  const [categoryId, setCategoryId] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [kitOverride, setKitOverride] = useState("");
  const [bundleItems, setBundleItems] = useState<BundleRow[]>([]);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [pickerId, setPickerId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");

  const loadData = () => {
    apiFetch<{ products: ApiProduct[] }>("/catalog/products?includeInactive=true")
      .then((res) => {
        setKits(res.products.filter((p) => p.type === "KIT" || p.type === "PROJECT"));
        const comps = res.products.filter((p) => p.type === "COMPONENT");
        setComponents(comps);
        if (comps.length && !pickerId) setPickerId(comps[0].id);
      })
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

  const itemsTotal = bundleItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

  const addBundleComponent = () => {
    const comp = components.find((c) => c.id === pickerId);
    if (!comp) return;
    setBundleItems((prev) => {
      const existing = prev.find((b) => b.componentProductId === comp.id);
      if (existing) {
        return prev.map((b) =>
          b.componentProductId === comp.id ? { ...b, quantity: b.quantity + 1 } : b
        );
      }
      return [
        ...prev,
        {
          componentProductId: comp.id,
          name: comp.name,
          quantity: 1,
          unitPrice: Number(comp.price),
        },
      ];
    });
  };

  const handleSave = async (e: React.FormEvent, publishStatus: boolean) => {
    e.preventDefault();
    if (!categoryId) {
      showToast({
        type: "error",
        title: "Category Required",
        message: "Please create or select a category before saving a kit or project.",
      });
      return;
    }
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    try {
      await apiFetch("/catalog/products", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          name,
          slug: `${slug}-${Date.now().toString().slice(-4)}`,
          type,
          shortDescription: shortDescription || undefined,
          price: kitOverride !== "" ? Number(kitOverride) : itemsTotal,
          discountPercent: 0,
          stockQuantity: 10,
          isBestseller,
          isNew,
          isActive: publishStatus,
          imageUrls: uploadedUrls.length > 0 ? uploadedUrls : undefined,
          bundleItems:
            composition === "bundle" && bundleItems.length > 0
              ? bundleItems.map((b) => ({
                  componentProductId: b.componentProductId,
                  quantity: b.quantity,
                }))
              : undefined,
        }),
      });
      showToast({
        type: "success",
        title: publishStatus ? "Kit / Project Published" : "Draft Saved",
        message: `"${name}" has been saved successfully.`,
      });
      setName("");
      setShortDescription("");
      setKitOverride("");
      setBundleItems([]);
      setUploadedUrls([]);
      loadData();
      setMode("list");
    } catch (err) {
      showToast({ type: "error", title: "Save Failed", message: (err as Error).message });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/catalog/products/${id}`, { method: "DELETE" });
      showToast({ type: "success", title: "Deleted", message: "Kit/Project removed successfully." });
      loadData();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    }
  };

  if (mode === "add") {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl font-bold text-brand-navy">Add Kit / Project</h1>
          <button type="button" onClick={() => setMode("list")} className="px-4 py-1.5 rounded-xl border border-slate-200 bg-brand-surface text-xs font-semibold">
            Back to list
          </button>
        </div>

        <form onSubmit={(e) => void handleSave(e, isActive)} className="bg-brand-surface rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Basic Info
            </h2>
            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Kit or project name" className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
              <select value={type} onChange={(e) => setType(e.target.value as "PROJECT" | "KIT")} className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                <option value="PROJECT">Project</option>
                <option value="KIT">Kit</option>
              </select>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <input value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} placeholder="Short description" className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 text-sm" />
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Composition
            </h2>
            <div className="flex gap-6 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2">
                <input type="radio" checked={composition === "bundle"} onChange={() => setComposition("bundle")} className="accent-brand-primary" />
                Bundle of products
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={composition === "standalone"} onChange={() => setComposition("standalone")} className="accent-brand-primary" />
                Standalone product
              </label>
            </div>

            {composition === "bundle" && (
              <>
                <div className="flex gap-2 text-sm">
                  <select value={pickerId} onChange={(e) => setPickerId(e.target.value)} className="flex-1 px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                    {components.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({formatRs(Number(c.price))})</option>
                    ))}
                  </select>
                  <button type="button" onClick={addBundleComponent} className="px-3 py-2 rounded-xl border border-brand-primary text-brand-primary text-xs font-semibold hover:bg-blue-50">
                    + Add component
                  </button>
                </div>

                {bundleItems.length > 0 && (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3">Product</th>
                          <th className="py-2 px-3">Qty</th>
                          <th className="py-2 px-3">Unit price</th>
                          <th className="py-2 px-3"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bundleItems.map((b) => (
                          <tr key={b.componentProductId}>
                            <td className="py-2 px-3 font-medium">{b.name}</td>
                            <td className="py-2 px-3">{b.quantity}</td>
                            <td className="py-2 px-3">{formatRs(b.unitPrice)}</td>
                            <td className="py-2 px-3 text-right">
                              <button type="button" onClick={() => setBundleItems((prev) => prev.filter((x) => x.componentProductId !== b.componentProductId))} className="text-red-600 hover:underline">
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3 text-sm pt-2">
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">Items total</label>
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 font-semibold text-brand-navy">
                      {formatRs(itemsTotal)}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">Kit price (override)</label>
                    <input type="number" min={0} placeholder="Leave blank for items total" value={kitOverride} onChange={(e) => setKitOverride(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
              Media (.webp only)
            </h2>
            <WebpImageUploader
              folder="products"
              value={uploadedUrls}
              onChange={setUploadedUrls}
              maxFiles={5}
            />
          </div>

          <div className="flex gap-5 text-xs text-slate-700">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={isBestseller} onChange={(e) => setIsBestseller(e.target.checked)} className="accent-brand-primary" /> Bestseller</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="accent-brand-primary" /> New</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="accent-brand-primary" /> Active</label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setMode("list")} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
            <button type="button" onClick={(e) => void handleSave(e, false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Save as draft</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700">Publish</button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Kits &amp; Projects</h1>
        <button type="button" onClick={() => setMode("add")} className="rt-btn-primary">
          + Add Kit / Project
        </button>
      </div>

      {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>}

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Kit / Project</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th className="w-24 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {kits.length > 0 ? (
              kits.map((k, idx) => (
                <tr key={k.id}>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td>
                    <p className="font-semibold text-brand-navy">{k.name}</p>
                    <p className="text-xs text-slate-500">{k.type}</p>
                  </td>
                  <td className="text-slate-700">{k.category.name}</td>
                  <td className="font-semibold text-brand-navy">{formatRs(Number(k.price))}</td>
                  <td>{k.stockQuantity}</td>
                  <td>
                    <span className={k.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {k.isActive ? "Active" : "Draft"}
                    </span>
                  </td>
                  <td className="text-center text-xs">
                    <button type="button" onClick={() => void handleDelete(k.id)} className="text-red-600 font-semibold hover:underline">
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">No kits or projects yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
