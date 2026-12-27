"use client";

import { useEffect, useState } from "react";
import { Eye, Headphones } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

const STATUS_MAP = {
  Pending: "PENDING",
  "In progress": "IN_PROGRESS",
  Resolved: "RESOLVED",
  Cancelled: "CANCELLED",
} as const;

type UiStatus = keyof typeof STATUS_MAP;

interface InquiryRow {
  id: string;
  contactName: string;
  email: string;
  phone: string;
  serviceName: string;
  message: string;
  adminRemarks?: string | null;
  status: "PENDING" | "IN_PROGRESS" | "RESOLVED" | "CANCELLED";
  createdAt: string;
}

function StatusBadge({ status }: { status: InquiryRow["status"] }) {
  if (status === "PENDING") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-800 text-xs font-semibold">
        Pending
      </span>
    );
  }
  if (status === "IN_PROGRESS") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-300 text-brand-primary text-xs font-semibold">
        In Progress
      </span>
    );
  }
  if (status === "RESOLVED") {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-semibold">
        Resolved
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-slate-600 text-xs font-semibold">
      Cancelled
    </span>
  );
}

export default function AdminInquiriesPage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [selected, setSelected] = useState<InquiryRow | null>(null);
  const [remarks, setRemarks] = useState("");
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ inquiries: InquiryRow[] }>("/inquiries")
      .then((res) => setRows(res.inquiries))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const openDetail = (row: InquiryRow) => {
    setSelected(row);
    setRemarks(row.adminRemarks ?? "");
  };

  const updateStatus = async (uiStatus: UiStatus) => {
    if (!selected) return;
    const apiStatus = STATUS_MAP[uiStatus];
    try {
      const res = await apiFetch<{ inquiry: InquiryRow }>(`/inquiries/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: apiStatus, adminRemarks: remarks }),
      });
      setRows((prev) => prev.map((r) => (r.id === selected.id ? res.inquiry : r)));
      showToast({
        type: "success",
        title: "Inquiry Updated",
        message: `Updated status to ${uiStatus}.`,
      });
      setSelected(null);
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    }
  };

  if (selected) {
    return (
      <div className="space-y-6 max-w-4xl page-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-brand-navy">Service Inquiry Details</h1>
            <p className="text-sm text-slate-500">Review message, add remarks, and update status.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-50"
            >
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold hover:bg-slate-50"
            >
              Back to list
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div className="space-y-1.5">
              <p><span className="inline-block w-28 text-slate-500">Customer</span><strong className="text-brand-navy">{selected.contactName}</strong></p>
              <p><span className="inline-block w-28 text-slate-500">Phone</span>{selected.phone}</p>
              <p><span className="inline-block w-28 text-slate-500">Email</span>{selected.email}</p>
            </div>
            <div className="space-y-1.5">
              <p><span className="inline-block w-28 text-slate-500">Service</span><span className="rt-badge-outline">{selected.serviceName}</span></p>
              <p><span className="inline-block w-28 text-slate-500">Date</span>{new Date(selected.createdAt).toLocaleString()}</p>
              <p><span className="inline-block w-28 text-slate-500">Status</span><StatusBadge status={selected.status} /></p>
            </div>
          </div>

          <div className="bg-brand-bg rounded-lg border border-slate-200 p-4 text-sm text-slate-700">
            <p className="text-xs font-semibold uppercase text-slate-500 mb-1">Message</p>
            <p>{selected.message}</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-brand-navy mb-1.5">Admin Remarks</label>
            <textarea
              rows={4}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Write follow-up notes or response details..."
              className="rt-input w-full"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(STATUS_MAP) as UiStatus[]).map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => void updateStatus(label)}
                className={`px-3.5 py-2 rounded-lg border text-xs font-semibold ${
                  selected.status === STATUS_MAP[label]
                    ? "bg-brand-primary text-white border-brand-primary"
                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const services = Array.from(new Set(rows.map((r) => r.serviceName)));
  const pendingCount = rows.filter((r) => r.status === "PENDING").length;
  const inProgressCount = rows.filter((r) => r.status === "IN_PROGRESS").length;
  const resolvedCount = rows.filter((r) => r.status === "RESOLVED").length;

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.contactName.toLowerCase().includes(q) ||
      r.serviceName.toLowerCase().includes(q) ||
      r.message.toLowerCase().includes(q);
    const matchService = serviceFilter === "ALL" || r.serviceName === serviceFilter;
    const matchStatus = statusFilter === "ALL" || r.status === statusFilter;
    return matchSearch && matchService && matchStatus;
  });

  return (
    <div className="space-y-5 page-enter">
      {/* Header matching inspired style */}
      <div>
        <div className="flex items-center gap-2.5">
          <Headphones className="h-6 w-6 text-brand-primary" />
          <h1 className="text-2xl font-bold text-brand-navy tracking-tight">Service Inquiries</h1>
        </div>
        <p className="text-sm text-slate-500 mt-0.5">
          Review and respond to customer training, project, and store service requests
        </p>
      </div>

      {/* 4 Tinted Status Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold text-slate-600">Total Requests</p>
          <p className="text-2xl font-bold text-brand-navy mt-1">{loading ? "—" : rows.length}</p>
        </div>
        <div className="bg-amber-50/40 rounded-xl border border-amber-200 p-4">
          <p className="text-xs font-semibold text-amber-700">Pending Review</p>
          <p className="text-2xl font-bold text-amber-800 mt-1">{loading ? "—" : pendingCount}</p>
        </div>
        <div className="bg-blue-50/40 rounded-xl border border-blue-200 p-4">
          <p className="text-xs font-semibold text-brand-primary">In Progress</p>
          <p className="text-2xl font-bold text-brand-primary mt-1">{loading ? "—" : inProgressCount}</p>
        </div>
        <div className="bg-emerald-50/40 rounded-xl border border-emerald-200 p-4">
          <p className="text-xs font-semibold text-emerald-700">Resolved</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{loading ? "—" : resolvedCount}</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, service or message..."
            className="rt-input w-72"
          />
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="rt-input text-slate-700"
          >
            <option value="ALL">All services</option>
            {services.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rt-input text-slate-700"
          >
            <option value="ALL">All status</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        <span className="text-xs font-semibold text-brand-navy">
          Showing {filtered.length} {filtered.length === 1 ? "inquiry" : "inquiries"}
        </span>
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
          {error}
        </p>
      )}

      {/* Golden-Yellow Header Table */}
      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Customer</th>
              <th>Service</th>
              <th>Message</th>
              <th>Status</th>
              <th>Date</th>
              <th className="w-28 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-slate-400">
                  Loading inquiries...
                </td>
              </tr>
            ) : filtered.length > 0 ? (
              filtered.map((row, idx) => (
                <tr key={row.id}>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td>
                    <p className="font-semibold text-brand-navy">{row.contactName}</p>
                    <p className="text-xs text-slate-500">{row.phone}</p>
                  </td>
                  <td>
                    <span className="rt-badge-outline">{row.serviceName}</span>
                  </td>
                  <td className="max-w-xs truncate font-medium text-slate-700">{row.message}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="font-semibold text-slate-700 whitespace-nowrap">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="text-center">
                    <button
                      type="button"
                      onClick={() => openDetail(row)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-slate-400">
                  No service inquiries yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
