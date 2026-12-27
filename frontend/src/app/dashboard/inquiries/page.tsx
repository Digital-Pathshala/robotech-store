"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { getSessionUser } from "@/lib/auth-client";
import { useToast } from "@/components/Toast";

interface InquiryRow {
  id: string;
  serviceName: string;
  message: string;
  status: string;
  adminRemarks?: string | null;
  createdAt: string;
}

export default function CustomerInquiriesPage() {
  const { showToast } = useToast();
  const [serviceName, setServiceName] = useState("Teacher Training");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadMine = () => {
    apiFetch<{ inquiries: InquiryRow[] }>("/inquiries/mine")
      .then((res) => setInquiries(res.inquiries))
      .catch(() => {});
  };

  useEffect(() => {
    loadMine();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const user = getSessionUser();
    try {
      await apiFetch("/inquiries", {
        method: "POST",
        body: JSON.stringify({
          contactName: user?.fullName || "Customer",
          email: user?.email || "",
          phone,
          serviceName,
          message,
        }),
      });
      showToast({
        type: "success",
        title: "Inquiry Submitted",
        message: "Your inquiry has been submitted successfully.",
      });
      setPhone("");
      setMessage("");
      loadMine();
    } catch (err) {
      showToast({
        type: "error",
        title: "Submit Failed",
        message: (err as Error).message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-brand-navy">Service Inquiries</h1>
        <p className="text-sm text-slate-500">Submit a request or track responses from the Robotech team.</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-brand-surface rounded-xl border border-slate-200 p-6 space-y-4 max-w-2xl shadow-sm"
      >
        <h2 className="font-heading text-lg font-semibold text-brand-navy">Submit New Inquiry</h2>
        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <select
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-brand-bg outline-none focus:border-brand-primary"
          >
            <option>Teacher Training</option>
            <option>Exhibition Guidance</option>
            <option>Project Guidance</option>
            <option>Science Guidance</option>
          </select>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-brand-bg outline-none focus:border-brand-primary"
            placeholder="Phone number"
            required
          />
        </div>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-brand-bg text-sm outline-none focus:border-brand-primary"
          rows={4}
          placeholder="Describe your school workshop or project requirement..."
          required
        />
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting ? "Sending..." : "Send Inquiry"}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-brand-navy">My Submitted Inquiries</h2>
        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th>Service</th>
                <th>Message</th>
                <th>Admin Remarks</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {inquiries.length > 0 ? (
                inquiries.map((inq, idx) => (
                  <tr key={inq.id}>
                    <td className="font-medium text-slate-700">{idx + 1}</td>
                    <td className="font-semibold text-brand-navy">{inq.serviceName}</td>
                    <td className="max-w-xs truncate">{inq.message}</td>
                    <td className="text-slate-500 max-w-xs truncate">{inq.adminRemarks || "-"}</td>
                    <td className="whitespace-nowrap">{new Date(inq.createdAt).toLocaleDateString()}</td>
                    <td>
                      <span
                        className={
                          inq.status === "RESOLVED" || inq.status === "IN_PROGRESS"
                            ? "rt-badge-solid"
                            : "rt-badge-outline"
                        }
                      >
                        {inq.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                    No service inquiries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
