"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

export default function SupportPolicyCmsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [category, setCategory] = useState("RETURN");
  const [displayOrder, setDisplayOrder] = useState("footer");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [preview, setPreview] = useState(false);

  const savePolicy = async (status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED") => {
    try {
      await apiFetch("/cms/policies", {
        method: "POST",
        body: JSON.stringify({
          title,
          slug: slug || title.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-"),
          category,
          displayOrder,
          description,
          content,
          status,
        }),
      });
      showToast({
        type: "success",
        title: "Policy Saved",
        message: `Support policy saved as ${status}.`,
      });
      router.push("/admin/cms");
    } catch (err) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: (err as Error).message,
      });
    }
  };

  return (
    <div className="space-y-5 page-enter">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-navy">Add Support Policy</h1>
        <Link href="/admin/cms" className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
          Back to CMS
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Basic Info
          </h2>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Title</label>
              <input value={title} onChange={(e) => { setTitle(e.target.value); setSlug(e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-")); }} placeholder="Policy title" className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Slug</label>
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="policy-slug" className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                <option value="RETURN">Return</option>
                <option value="REFUND">Refund</option>
                <option value="WARRANTY">Warranty</option>
                <option value="SHIPPING">Shipping</option>
                <option value="PRIVACY">Privacy</option>
                <option value="TERMS">Terms</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Display Location</label>
              <select value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                <option value="footer">Footer</option>
                <option value="support page">Support Page</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Policy Content
          </h2>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Short description" className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 text-sm outline-none focus:border-brand-primary" />
          <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={5} placeholder="Full policy content..." className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 text-sm outline-none focus:border-brand-primary" />
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            className="px-3.5 py-1.5 rounded-xl border border-brand-primary text-brand-primary text-xs font-semibold hover:bg-blue-50"
          >
            {preview ? "Hide preview" : "Preview support policy"}
          </button>
          {preview && (
            <div className="bg-brand-bg rounded-xl border border-slate-200 p-4 space-y-1">
              <h3 className="text-base font-bold text-brand-navy">{title || "Policy Title Preview"}</h3>
              <p className="text-xs text-slate-500">{description || "Short policy description."}</p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap pt-1">{content || "Full policy content appears here."}</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
          <Link href="/admin/cms" className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</Link>
          <button type="button" onClick={() => void savePolicy("UNPUBLISHED")} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Unpublish</button>
          <button type="button" onClick={() => void savePolicy("DRAFT")} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Save as draft</button>
          <button type="button" onClick={() => void savePolicy("PUBLISHED")} className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700">Publish</button>
        </div>
      </div>
    </div>
  );
}
