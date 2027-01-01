"use client";

import { useEffect, useMemo, useState } from "react";
import { Package, Plus, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
import { formatRs } from "@/lib/catalog-data";
import { DateModeSelector } from "@/components/DateModeSelector";
import { matchesDateFilter, type DateMode } from "@/lib/date-utils";
import { ConfirmDeleteModal } from "@/components/Modal";
import { Spinner } from "@/components/Spinner";
import { RichTextEditor } from "@/components/RichTextEditor";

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
  createdAt?: string;
  category: { id: string; name: string };
  media?: { url: string; isPrimary?: boolean }[];
}

interface BundleRow {
  componentProductId: string;
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
}

export default function AdminKitsPage() {
  const { showToast } = useToast();
  const [mode, setMode] = useState<"list" | "add">("list");
  const [kits, setKits] = useState<ApiProduct[]>([]);
  const [components, setComponents] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("NP");
  const [deleteTarget, setDeleteTarget] = useState<ApiProduct | null>(null);
  const [busy, setBusy] = useState(false);

  const [composition, setComposition] = useState<"bundle" | "standalone">("bundle");
  const [name, setName] = useState("");
  const [type, setType] = useState<"PROJECT" | "KIT">("KIT");
  const [categoryId, setCategoryId] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [skillLevel, setSkillLevel] = useState("Beginner");
  const [kitOverride, setKitOverride] = useState("");
  const [bundleItems, setBundleItems] = useState<BundleRow[]>([]);
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [pickerId, setPickerId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");

  const loadData = () => {
    setLoading(true);
    apiFetch<{ products: ApiProduct[] }>("/catalog/products?includeInactive=true")
      .then((res) => {
        setKits(res.products.filter((p) => p.type === "KIT" || p.type === "PROJECT"));
        const comps = res.products.filter((p) => p.type === "COMPONENT");
        setComponents(comps);
        if (comps.length && !pickerId) setPickerId(comps[0].id);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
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

  const filteredKits = useMemo(() => {
    return kits.filter((k) => {
      const q = search.trim().toLowerCase();
      const matchSearch = !q || k.name.toLowerCase().includes(q) || k.category.name.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "ALL" || (statusFilter === "ACTIVE" ? k.isActive : !k.isActive);
      const matchDate = matchesDateFilter(k.createdAt, dateFilter);
      return matchSearch && matchStatus && matchDate;
    });
  }, [kits, search, statusFilter, dateFilter]);

  const itemsTotal = bundleItems.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

  const addBundleComponent = () => {
    const comp = components.find((c) => c.id === pickerId);
    if (!comp) return;
    const img = comp.media?.find((m) => m.isPrimary)?.url || comp.media?.[0]?.url;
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
          imageUrl: img,
          quantity: 1,
          unitPrice: Number(comp.price),
        },
      ];
    });
  };

  const handleSave = async (e: React.FormEvent, publishStatus: boolean) => {
    e.preventDefault();
    if (!categoryId) {
      showToast({ type: "error", title: "Category Required", message: "Please select a category." });
      return;
    }
    setBusy(true);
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
          description: fullDescription || shortDescription || undefined,
          price: kitOverride !== "" ? Number(kitOverride) : itemsTotal,
          discountPercent: 0,
          stockQuantity: 10,
          specs: { Level: skillLevel },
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
      setFullDescription("");
      setKitOverride("");
      setBundleItems([]);
      setUploadedUrls([]);
      loadData();
      setMode("list");
    } catch (err) {
      showToast({ type: "error", title: "Save Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/catalog/products/${deleteTarget.id}`, { method: "DELETE" });
      showToast({ type: "success", title: "Deleted", message: `"${deleteTarget.name}" removed.` });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  if (mode === "add") {
    return (
      <div className="space-y-5 w-full">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Add Kit / Project</h1>
          <button type="button" onClick={() => setMode("list")} className="px-4 py-2 rounded-lg border border-black bg-white text-xs">
            Back to list
          </button>
        </div>

        <form onSubmit={(e) => void handleSave(e, isActive)} className="space-y-6 w-full">
          <div className="space-y-3">
            <h2 className="text-base border-b border-slate-200 pb-2">Basic Info</h2>
            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Kit or project name" className="rt-input w-full" />
              <select value={type} onChange={(e) => setType(e.target.value as "PROJECT" | "KIT")} className="rt-input w-full">
                <option value="KIT">Kit</option>
                <option value="PROJECT">Project</option>
              </select>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="rt-input w-full">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <RichTextEditor
              label="Short Description"
              value={shortDescription}
              onChange={setShortDescription}
              minHeight="120px"
            />
            <RichTextEditor
              label="Full Description"
              value={fullDescription}
              onChange={setFullDescription}
              minHeight="240px"
            />
            <div className="max-w-xs">
              <label className="text-xs block mb-1">Skill level</label>
              <select value={skillLevel} onChange={(e) => setSkillLevel(e.target.value)} className="rt-input w-full">
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base border-b border-slate-200 pb-2">Composition</h2>
            <div className="flex gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" checked={composition === "bundle"} onChange={() => setComposition("bundle")} />
                Bundle of products
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={composition === "standalone"} onChange={() => setComposition("standalone")} />
                Standalone product
              </label>
            </div>

            {composition === "bundle" && (
              <>
                <div className="flex flex-wrap gap-2 text-sm">
                  <select value={pickerId} onChange={(e) => setPickerId(e.target.value)} className="rt-input flex-1 min-w-[200px]">
                    {components.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({formatRs(Number(c.price))})</option>
                    ))}
                  </select>
                  <button type="button" onClick={addBundleComponent} className="rt-btn-primary text-xs py-2">
                    <Plus className="h-3.5 w-3.5" /> Add component
                  </button>
                </div>

                {bundleItems.length > 0 && (
                  <div className="rt-table-wrap">
                    <table className="rt-table">
                      <thead>
                        <tr>
                          <th>Image</th>
                          <th>Product</th>
                          <th>Qty</th>
                          <th>Unit price</th>
                          <th className="text-center">Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bundleItems.map((b) => (
                          <tr key={b.componentProductId}>
                            <td>
                              {b.imageUrl ? (
                                <img src={b.imageUrl} alt={b.name} className="h-10 w-10 rounded object-cover border border-slate-200" />
                              ) : (
                                <span className="h-10 w-10 rounded bg-slate-100 border border-slate-200 inline-flex items-center justify-center">
                                  <Package className="h-4 w-4" />
                                </span>
                              )}
                            </td>
                            <td>{b.name}</td>
                            <td>{b.quantity}</td>
                            <td>{formatRs(b.unitPrice)}</td>
                            <td className="text-center">
                              <button
                                type="button"
                                onClick={() => setBundleItems((prev) => prev.filter((x) => x.componentProductId !== b.componentProductId))}
                                className="px-3 py-1 rounded border border-black bg-red-100 text-xs"
                              >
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
                    <label className="text-xs block mb-1">Bundle total</label>
                    <div className="px-3 py-2 rounded-lg bg-amber-50 border border-black">
                      {formatRs(itemsTotal)}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs block mb-1">Kit price (override)</label>
                    <input type="number" min={0} placeholder="Leave blank for bundle total" value={kitOverride} onChange={(e) => setKitOverride(e.target.value)} className="rt-input w-full" />
                  </div>
                </div>
              </>
            )}

            {composition === "standalone" && (
              <div className="max-w-sm text-sm pt-2">
                <label className="text-xs font-semibold block mb-1">Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  placeholder="Enter price"
                  value={kitOverride}
                  onChange={(e) => setKitOverride(e.target.value)}
                  className="rt-input w-full"
                />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-base border-b border-slate-200 pb-2">Media</h2>
            <WebpImageUploader folder="components" value={uploadedUrls} onChange={setUploadedUrls} maxFiles={5} />
          </div>

          <div className="flex gap-5 text-sm">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={isBestseller} onChange={(e) => setIsBestseller(e.target.checked)} /> Bestseller</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} /> New</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Active</label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setMode("list")} className="px-4 py-2 rounded-lg border border-black bg-white text-xs">Cancel</button>
            <button type="button" disabled={busy} onClick={(e) => void handleSave(e, false)} className="px-4 py-2 rounded-lg border border-black bg-white text-xs min-w-[100px] inline-flex items-center justify-center">
              {busy ? <Spinner size="sm" /> : "Save as draft"}
            </button>
            <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[90px] justify-center">
              {busy ? <Spinner size="sm" /> : "Publish"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Kits &amp; Projects</h1>
        <div className="flex items-center gap-2">
          <DateModeSelector value={dateMode} onChange={setDateMode} />
          <button type="button" onClick={() => setMode("add")} className="rt-btn-primary">
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2">
          <Search className="h-4 w-4 mr-2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search kits" className="text-sm outline-none bg-transparent w-48" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rt-input">
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
        </select>
        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="rt-input" />
      </div>

      {error && <p className="text-sm bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>}

      <div className="rt-table-wrap">
        <table className="rt-table min-w-[900px]">
          <thead>
            <tr>
              <th className="w-14">S.N</th>
              <th>Name</th>
              <th>Image</th>
              <th>Category</th>
              <th>Type</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="py-12 text-center"><Spinner size="lg" /></td></tr>
            ) : filteredKits.length > 0 ? (
              filteredKits.map((k, idx) => {
                const img = k.media?.find((m) => m.isPrimary)?.url || k.media?.[0]?.url;
                return (
                  <tr key={k.id}>
                    <td>{idx + 1}</td>
                    <td>{k.name}</td>
                    <td>
                      {img ? (
                        <img src={img} alt={k.name} className="h-10 w-10 rounded object-cover border border-slate-200" />
                      ) : "-"}
                    </td>
                    <td>{k.category.name}</td>
                    <td>{k.type}</td>
                    <td className="whitespace-nowrap">{formatRs(Number(k.price))}</td>
                    <td>{k.stockQuantity}</td>
                    <td>
                      <span className={k.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                        {k.isActive ? "Active" : "Draft"}
                      </span>
                    </td>
                    <td className="text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            showToast({
                              type: "success",
                              title: k.name,
                              message: `${k.category.name} • ${k.type} • ${formatRs(Number(k.price))}`,
                            });
                          }}
                          className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setName(k.name);
                            setType(k.type as "PROJECT" | "KIT");
                            setCategoryId(k.category.id);
                            setKitOverride(String(k.price));
                            setIsActive(k.isActive);
                            setMode("add");
                          }}
                          className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(k)}
                          className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                          aria-label={`Delete ${k.name}`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr><td colSpan={9} className="py-10 text-center text-sm">No kits or projects yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {deleteTarget && (
        <ConfirmDeleteModal
          label={deleteTarget.name}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
