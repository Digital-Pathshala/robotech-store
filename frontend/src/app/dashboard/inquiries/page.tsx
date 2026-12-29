"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { getSessionUser } from "@/lib/auth-client";
import { useToast } from "@/components/Toast";
import {
  formatDisplayDate,
  formatDisplayDateTime,
  matchesDateFilter,
  type DateMode,
} from "@/lib/date-utils";
import { DateModeSelector } from "@/components/DateModeSelector";
import { ConfirmDeleteModal, Modal } from "@/components/Modal";
import { Spinner } from "@/components/Spinner";

interface InquiryRow {
  id: string;
  contactName: string;
  email: string;
  phone: string;
  serviceName: string;
  message: string;
  status: string;
  adminRemarks?: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function CustomerInquiriesPage() {
  const { showToast } = useToast();
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("NP");

  const [detailInquiry, setDetailInquiry] = useState<InquiryRow | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [editInquiry, setEditInquiry] = useState<InquiryRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InquiryRow | null>(null);

  const [form, setForm] = useState({
    contactName: "",
    serviceName: "Teacher Training",
    phone: "",
    message: "",
  });
  const [busy, setBusy] = useState(false);

  const loadMine = () => {
    apiFetch<{ inquiries: InquiryRow[] }>("/inquiries/mine")
      .then((res) => setInquiries(res.inquiries))
      .catch(() => {})
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    loadMine();
  }, []);

  const serviceTypes = useMemo(() => {
    const base = new Set(["Teacher Training", "Exhibition Guidance", "Project Guidance", "Science Guidance"]);
    for (const i of inquiries) base.add(i.serviceName);
    return Array.from(base);
  }, [inquiries]);

  const filtered = useMemo(() => {
    return inquiries.filter((inq) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        inq.contactName.toLowerCase().includes(q) ||
        inq.serviceName.toLowerCase().includes(q) ||
        inq.message.toLowerCase().includes(q);
      const matchService = serviceFilter === "all" || inq.serviceName === serviceFilter;
      const matchStatus = statusFilter === "all" || inq.status === statusFilter;
      const matchDate = matchesDateFilter(inq.createdAt, dateFilter);
      return matchSearch && matchService && matchStatus && matchDate;
    });
  }, [inquiries, search, serviceFilter, statusFilter, dateFilter]);

  const openNew = () => {
    const user = getSessionUser();
    setForm({
      contactName: user?.fullName || "",
      serviceName: "Teacher Training",
      phone: "",
      message: "",
    });
    setShowNewModal(true);
  };

  const openEdit = (inq: InquiryRow) => {
    setForm({
      contactName: inq.contactName,
      serviceName: inq.serviceName,
      phone: inq.phone,
      message: inq.message,
    });
    setEditInquiry(inq);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const user = getSessionUser();
    try {
      await apiFetch("/inquiries", {
        method: "POST",
        body: JSON.stringify({
          contactName: form.contactName.trim(),
          email: user?.email || "",
          phone: form.phone.trim(),
          serviceName: form.serviceName,
          message: form.message.trim(),
        }),
      });
      showToast({
        type: "success",
        title: "Inquiry Submitted",
        message: "Your inquiry has been submitted successfully.",
      });
      setShowNewModal(false);
      loadMine();
    } catch (err) {
      showToast({
        type: "error",
        title: "Submit Failed",
        message: (err as Error).message,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editInquiry) return;
    setBusy(true);
    try {
      await apiFetch(`/inquiries/mine/${editInquiry.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          contactName: form.contactName.trim(),
          phone: form.phone.trim(),
          serviceName: form.serviceName,
          message: form.message.trim(),
        }),
      });
      showToast({ type: "success", title: "Updated", message: "Inquiry updated successfully." });
      setEditInquiry(null);
      loadMine();
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiFetch(`/inquiries/mine/${deleteTarget.id}`, { method: "DELETE" });
      showToast({ type: "success", title: "Deleted", message: "Inquiry deleted." });
      setDeleteTarget(null);
      loadMine();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  if (detailInquiry) {
    return (
      <div className="space-y-6 w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">Inquiry details</h1>
          <div className="flex items-center gap-2">
            <DateModeSelector value={dateMode} onChange={setDateMode} />
            <button
              type="button"
              onClick={() => setDetailInquiry(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 text-sm">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">Name</p>
              <p className="text-base font-semibold text-brand-navy mt-0.5">{detailInquiry.contactName}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Service type</p>
              <p className="text-base font-semibold text-brand-navy mt-0.5">{detailInquiry.serviceName}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Status</p>
              <div className="mt-1">
                <span
                  className={
                    detailInquiry.status === "RESOLVED" || detailInquiry.status === "IN_PROGRESS"
                      ? "rt-badge-solid"
                      : "rt-badge-outline"
                  }
                >
                  {detailInquiry.status}
                </span>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Created at</p>
              <p className="font-medium mt-0.5">{formatDisplayDateTime(detailInquiry.createdAt, dateMode)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Updated at</p>
              <p className="font-medium mt-0.5">{formatDisplayDateTime(detailInquiry.updatedAt, dateMode)}</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-500 mb-1">Message</p>
            <p className="text-slate-800 whitespace-pre-line leading-relaxed">{detailInquiry.message}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold text-brand-navy">Inquiries</h1>
        <div className="flex items-center gap-2">
          <DateModeSelector value={dateMode} onChange={setDateMode} />
          <button type="button" onClick={openNew} className="rt-btn-primary text-sm">
            <Plus className="h-4 w-4" />
            New Inquiry
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2">
          <Search className="h-4 w-4 text-slate-400 mr-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inquiry"
            className="text-sm outline-none bg-transparent w-48"
          />
        </div>
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="rt-input"
        >
          <option value="all">All Service Types</option>
          {serviceTypes.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rt-input"
        >
          <option value="all">All Status</option>
          <option value="PENDING">PENDING</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rt-input"
        />
      </div>

      <div className="rt-table-wrap">
        <table className="rt-table min-w-[920px]">
          <thead>
            <tr>
              <th className="w-14">S.N</th>
              <th>Inquiry Name</th>
              <th>Service Type</th>
              <th>Message</th>
              <th>Status</th>
              <th>Inquiry Created At</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {!loaded ? (
              <tr>
                <td colSpan={7} className="h-[320px] text-center align-middle">
                  <div className="flex min-h-[320px] w-full items-center justify-center">
                    <Spinner size="lg" />
                  </div>
                </td>
              </tr>
            ) : filtered.length > 0 ? (
              filtered.map((inq, idx) => (
                <tr key={inq.id}>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{inq.contactName}</td>
                  <td className="whitespace-nowrap">{inq.serviceName}</td>
                  <td className="max-w-xs truncate" title={inq.message}>{inq.message}</td>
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
                  <td className="whitespace-nowrap">{formatDisplayDate(inq.createdAt, dateMode)}</td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDetailInquiry(inq)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="View inquiry"
                        aria-label="View inquiry"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(inq)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="Edit inquiry"
                        aria-label="Edit inquiry"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(inq)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="Delete inquiry"
                        aria-label="Delete inquiry"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="h-[320px] text-center align-middle text-sm font-bold text-black">
                  <div className="flex min-h-[320px] w-full items-center justify-center">
                    {inquiries.length === 0 ? "No service inquiries yet." : "No matching inquiries found."}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showNewModal && (
        <Modal title="New Inquiry" onClose={() => setShowNewModal(false)}>
          <form onSubmit={handleCreate} className="space-y-3 text-sm">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Inquiry name</span>
              <input
                required
                value={form.contactName}
                onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
                className="rt-input w-full"
                placeholder="Enter inquiry name"
              />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Service type</span>
                <select
                  value={form.serviceName}
                  onChange={(e) => setForm((f) => ({ ...f, serviceName: e.target.value }))}
                  className="rt-input w-full"
                >
                  {serviceTypes.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Phone number</span>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rt-input w-full"
                  placeholder="Phone number"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Message</span>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                className="rt-input w-full"
                placeholder="Describe your school workshop or project requirement..."
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[110px] justify-center disabled:opacity-50">
                {busy ? <Spinner size="sm" /> : "Send Inquiry"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editInquiry && (
        <Modal title="Edit Inquiry" onClose={() => setEditInquiry(null)}>
          <form onSubmit={handleSaveEdit} className="space-y-3 text-sm">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Inquiry name</span>
              <input
                required
                value={form.contactName}
                onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
                className="rt-input w-full"
              />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Service type</span>
                <select
                  value={form.serviceName}
                  onChange={(e) => setForm((f) => ({ ...f, serviceName: e.target.value }))}
                  className="rt-input w-full"
                >
                  {serviceTypes.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Phone number</span>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rt-input w-full"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Message</span>
              <textarea
                required
                rows={4}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                className="rt-input w-full"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditInquiry(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[110px] justify-center disabled:opacity-50">
                {busy ? <Spinner size="sm" /> : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          label={deleteTarget.contactName}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}
