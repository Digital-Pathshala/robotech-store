"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/Spinner";

export default function ContactInfoCmsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/cms/contacts", {
        method: "POST",
        body: JSON.stringify({ email, phone, address, isActive }),
      });
      showToast({
        type: "success",
        title: "Contact Saved",
        message: "Contact information has been added successfully.",
      });
      router.push("/admin/cms");
    } catch (err) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: (err as Error).message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 page-enter">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-navy">Add Contact Information</h1>
        <Link href="/admin/cms" className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
          Back to CMS
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Contact Details
          </h2>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Email</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="support@robotechstore.com" required className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Phone Number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+977-98XXXXXXXX" required className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-slate-600 block mb-1">Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, City, Nepal" required className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200 outline-none focus:border-brand-primary" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Status</label>
              <select value={isActive ? "Active" : "Inactive"} onChange={(e) => setIsActive(e.target.value === "Active")} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200">
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Link href="/admin/cms" className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</Link>
          <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 min-w-[116px] inline-flex items-center justify-center">
            {submitting ? <Spinner size="sm" /> : "Save Contact"}
          </button>
        </div>
      </form>
    </div>
  );
}
