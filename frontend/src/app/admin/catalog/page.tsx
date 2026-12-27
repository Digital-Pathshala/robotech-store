"use client";

import { useState } from "react";
import { CATALOG_ITEMS, CATEGORIES, formatRs } from "@/lib/catalog-data";

export default function AdminCatalogPage() {
  const [tab, setTab] = useState<"components" | "kits" | "categories">("components");
  const [fileError, setFileError] = useState("");

  const handleFileCheck = (file: File | undefined) => {
    if (!file) return;
    const isWebp = file.type === "image/webp" && file.name.toLowerCase().endsWith(".webp");
    setFileError(isWebp ? "" : "Strict policy: Only .webp image files (image/webp) are allowed.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-bold text-brand-navy">Catalog Management</h1>
        <div className="flex gap-2">
          {(["components", "kits", "categories"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold capitalize ${
                tab === t ? "bg-brand-primary text-white" : "bg-brand-surface border border-slate-200 text-slate-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-brand-surface rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-heading text-lg font-semibold">Strict .webp Media Validation</h2>
        <input
          type="file"
          accept=".webp,image/webp"
          onChange={(e) => handleFileCheck(e.target.files?.[0])}
          className="text-sm"
        />
        {fileError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5">
            {fileError}
          </p>
        )}
      </div>

      {tab === "categories" ? (
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CATEGORIES.map((c) => (
            <div key={c.slug} className="p-4 rounded-xl border border-slate-200 bg-brand-bg">
              <p className="font-heading font-semibold">{c.name}</p>
              <p className="text-xs text-slate-500">Slug: {c.slug}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Price</th>
                <th className="py-2 pr-4">Discount</th>
                <th className="py-2">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CATALOG_ITEMS.filter((i) =>
                tab === "kits" ? i.type === "KIT" || i.type === "PROJECT" : i.type === "COMPONENT"
              ).map((i) => (
                <tr key={i.id}>
                  <td className="py-3 pr-4 font-medium">{i.name}</td>
                  <td className="py-3 pr-4">{i.category}</td>
                  <td className="py-3 pr-4">{i.type}</td>
                  <td className="py-3 pr-4">{formatRs(i.price)}</td>
                  <td className="py-3 pr-4">{i.discountPercent}%</td>
                  <td className="py-3">{i.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
