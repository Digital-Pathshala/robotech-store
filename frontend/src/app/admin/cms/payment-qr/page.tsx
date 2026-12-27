"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { WebpImageUploader } from "@/components/WebpImageUploader";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/Spinner";

const METHOD_MAP = {
  Khalti: "KHALTI",
  Esewa: "ESEWA",
  "Bank Transfer": "BANK_TRANSFER",
  "Mobile Banking": "MOBILE_BANKING",
  "Cash on delivery": "COD",
} as const;

export default function PaymentQrCmsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [option, setOption] = useState<keyof typeof METHOD_MAP>("Esewa");
  const [qrUrls, setQrUrls] = useState<string[]>([]);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qrUrls.length === 0) {
      showToast({
        type: "error",
        title: "QR Image Required",
        message: "Please upload a QR image before saving.",
      });
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch("/cms/payment-qrs", {
        method: "POST",
        body: JSON.stringify({
          method: METHOD_MAP[option],
          qrImageUrl: qrUrls[0],
          displayOrder: Math.max(0, Number(displayOrder) || 0),
          isActive: true,
        }),
      });
      showToast({
        type: "success",
        title: "Payment QR Saved",
        message: `Payment QR (${option}) has been saved successfully.`,
      });
      router.push("/admin/cms");
    } catch (error) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: (error as Error).message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 page-enter">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-navy">Add Payment QR</h1>
        <Link href="/admin/cms" className="px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold">
          Back to CMS
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6 max-w-3xl">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            Payment Details
          </h2>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Payment Option</label>
              <select
                value={option}
                onChange={(e) => setOption(e.target.value as keyof typeof METHOD_MAP)}
                className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200"
              >
                <option>Khalti</option>
                <option>Esewa</option>
                <option>Bank Transfer</option>
                <option>Mobile Banking</option>
                <option>Cash on delivery</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Display Order</label>
              <input type="number" min={0} value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl bg-brand-bg border border-slate-200" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-brand-primary border-b border-slate-100 pb-2">
            QR Image (.webp only)
          </h2>
          <WebpImageUploader folder="qr" value={qrUrls} onChange={setQrUrls} maxFiles={1} />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Link href="/admin/cms" className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</Link>
          <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 min-w-[128px] inline-flex items-center justify-center">
            {submitting ? <Spinner size="sm" /> : "Save Payment QR"}
          </button>
        </div>
      </form>
    </div>
  );
}
