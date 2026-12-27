"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/Spinner";

export default function BasicContentCmsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [heroTitle, setHeroTitle] = useState("Build Faster With Verified Robotics Kits & Components");
  const [heroSubtitle, setHeroSubtitle] = useState(
    "Everything schools, colleges, and makers need—sensors, Arduino boards, complete project kits, bulk campus pricing, and teacher guidance."
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!heroTitle.trim() || !heroSubtitle.trim()) {
      showToast({
        type: "error",
        title: "Missing Fields",
        message: "Please fill in both Hero Title and Hero Subtitle.",
      });
      return;
    }
    setSaving(true);
    try {
      await Promise.all([
        apiFetch("/cms/basic-content", { method: "PUT", body: JSON.stringify({ key: "hero_title", value: heroTitle.trim() }) }),
        apiFetch("/cms/basic-content", { method: "PUT", body: JSON.stringify({ key: "hero_subtitle", value: heroSubtitle.trim() }) }),
      ]);
      showToast({
        type: "success",
        title: "Changes Saved",
        message: "Basic content saved successfully.",
      });
      router.push("/admin/cms");
    } catch (err) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: (err as Error).message || "Unable to save basic content.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 w-full page-enter">
      <h1 className="text-2xl font-bold text-black">Basic Content</h1>
      <div className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Hero Title</label>
          <input value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Hero Subtitle</label>
          <textarea value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} rows={3} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 min-w-[116px] inline-flex items-center justify-center"
        >
          {saving ? <Spinner size="sm" /> : "Save Changes"}
        </button>
      </div>
    </div>
  );
}
