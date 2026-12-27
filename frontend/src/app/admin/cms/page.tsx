"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, ImageOff, Pencil, Trash2, Upload, X } from "lucide-react";
import { apiFetch, uploadWebpFile } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

interface ContactItem {
  id: string;
  email: string;
  phone: string;
  address: string;
  isActive: boolean;
}

interface SocialItem {
  id: string;
  platformName: string;
  url: string;
  iconUrl?: string | null;
  displayOrder?: number;
  isActive: boolean;
}

interface QrItem {
  id: string;
  method: string;
  qrImageUrl: string;
  displayOrder?: number;
  isActive: boolean;
}

interface PolicyItem {
  id: string;
  title: string;
  description: string;
  content: string;
  slug: string;
  category: string;
  status: string;
}

interface CmsOverview {
  contacts: ContactItem[];
  socialIcons: SocialItem[];
  paymentQrs: QrItem[];
  policies: PolicyItem[];
}

type ModalState =
  | { mode: "view" | "edit"; section: "contact"; item: ContactItem }
  | { mode: "view" | "edit"; section: "social"; item: SocialItem }
  | { mode: "view" | "edit"; section: "qr"; item: QrItem }
  | { mode: "view" | "edit"; section: "policy"; item: PolicyItem }
  | null;

interface DeleteTarget {
  endpoint: string;
  label: string;
  itemName: string;
}

function ImageThumb({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="h-12 w-12 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-400">
        <ImageOff className="h-4 w-4" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-12 w-12 rounded-lg border border-slate-200 object-cover bg-white"
    />
  );
}

export default function AdminCmsOverviewPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<CmsOverview>({
    contacts: [],
    socialIcons: [],
    paymentQrs: [],
    policies: [],
  });
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<ModalState>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [draft, setDraft] = useState<Record<string, string | boolean>>({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = () => {
    setLoading(true);
    apiFetch<CmsOverview>("/cms/overview")
      .then((res) => setData(res))
      .catch((err: Error) => {
        showToast({ type: "error", title: "Load Failed", message: err.message });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openModal = (state: NonNullable<ModalState>) => {
    setModal(state);
    if (state.section === "contact") {
      setDraft({
        email: state.item.email,
        phone: state.item.phone,
        address: state.item.address,
        isActive: state.item.isActive,
      });
    } else if (state.section === "social") {
      setDraft({
        platformName: state.item.platformName,
        url: state.item.url,
        iconUrl: state.item.iconUrl || "",
        isActive: state.item.isActive,
      });
    } else if (state.section === "qr") {
      setDraft({
        method: state.item.method,
        qrImageUrl: state.item.qrImageUrl,
        isActive: state.item.isActive,
      });
    } else {
      setDraft({
        title: state.item.title,
        description: state.item.description,
        content: state.item.content,
        status: state.item.status,
      });
    }
  };

  const handleModalImageUpload = async (
    file: File | undefined,
    folder: "qr" | "social",
    field: "qrImageUrl" | "iconUrl"
  ) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadWebpFile(file, folder);
      setDraft((prev) => ({ ...prev, [field]: uploaded.publicUrl }));
      showToast({ type: "success", title: "Image Uploaded", message: "Image converted to WebP and ready to save." });
    } catch (err) {
      showToast({ type: "error", title: "Upload Failed", message: (err as Error).message });
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiFetch(deleteTarget.endpoint, { method: "DELETE" });
      showToast({
        type: "success",
        title: "Moved to Trash",
        message: `"${deleteTarget.itemName}" moved to Trash. You can recover it within 30 days.`,
      });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || modal.mode !== "edit") return;
    setSaving(true);
    try {
      if (modal.section === "contact") {
        await apiFetch(`/cms/contacts/${modal.item.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            email: draft.email,
            phone: draft.phone,
            address: draft.address,
            isActive: draft.isActive,
          }),
        });
      } else if (modal.section === "social") {
        await apiFetch(`/cms/social/${modal.item.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            platformName: draft.platformName,
            url: draft.url,
            iconUrl: draft.iconUrl || undefined,
            isActive: draft.isActive,
          }),
        });
      } else if (modal.section === "qr") {
        await apiFetch(`/cms/payment-qrs/${modal.item.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            method: draft.method,
            qrImageUrl: draft.qrImageUrl,
            isActive: draft.isActive,
          }),
        });
      } else {
        await apiFetch(`/cms/policies/${modal.item.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: draft.title,
            description: draft.description,
            content: draft.content,
            status: draft.status,
          }),
        });
      }
      showToast({
        type: "success",
        title: "Changes Saved",
        message: "Updated successfully.",
      });
      setModal(null);
      loadData();
    } catch (err) {
      showToast({ type: "error", title: "Save Failed", message: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const actionButtons = (
    onView: () => void,
    onEdit: () => void,
    onDelete: () => void
  ) => (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={onView}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        <Eye className="h-3 w-3" /> View
      </button>
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 text-xs font-semibold text-brand-primary hover:bg-blue-100"
      >
        <Pencil className="h-3 w-3" /> Edit
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-50 text-xs font-semibold text-red-600 hover:bg-red-100"
      >
        <Trash2 className="h-3 w-3" /> Delete
      </button>
    </div>
  );

  return (
    <div className="space-y-8 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Content Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage contact details, social icons, payment QRs, and support policies.
          </p>
        </div>
        <Link
          href="/admin/trash"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Trash2 className="h-3.5 w-3.5 text-red-500" /> View Trash
        </Link>
      </div>

      {/* Contact Information */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-navy">Contact Information</h2>
          <Link href="/admin/cms/contact" className="rt-btn-primary text-xs py-2">
            + Add Contact
          </Link>
        </div>
        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th>Email</th>
                <th>Phone number</th>
                <th>Address</th>
                <th>Status</th>
                <th className="w-56 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-400">Loading...</td></tr>
              ) : data.contacts.length > 0 ? data.contacts.map((c, idx) => (
                <tr key={c.id}>
                  <td className="font-medium">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{c.email}</td>
                  <td>{c.phone}</td>
                  <td>{c.address}</td>
                  <td>
                    <span className={c.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {c.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-center">
                    {actionButtons(
                      () => openModal({ mode: "view", section: "contact", item: c }),
                      () => openModal({ mode: "edit", section: "contact", item: c }),
                      () => setDeleteTarget({ endpoint: `/cms/contacts/${c.id}`, label: "Contact", itemName: c.email })
                    )}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-400">No contact entries yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Social Icon */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-navy">Social Icon</h2>
          <Link href="/admin/cms/social" className="rt-btn-primary text-xs py-2">
            + Add Social Icon
          </Link>
        </div>
        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th>Platform</th>
                <th>URL</th>
                <th>Icon</th>
                <th>Status</th>
                <th className="w-56 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-400">Loading...</td></tr>
              ) : data.socialIcons.length > 0 ? data.socialIcons.map((s, idx) => (
                <tr key={s.id}>
                  <td className="font-medium">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{s.platformName}</td>
                  <td className="max-w-xs truncate">{s.url}</td>
                  <td>
                    <ImageThumb src={s.iconUrl} alt={s.platformName} />
                  </td>
                  <td>
                    <span className={s.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-center">
                    {actionButtons(
                      () => openModal({ mode: "view", section: "social", item: s }),
                      () => openModal({ mode: "edit", section: "social", item: s }),
                      () => setDeleteTarget({ endpoint: `/cms/social/${s.id}`, label: "Social Icon", itemName: s.platformName })
                    )}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-400">No social icons yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment QR */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-navy">Payment QR</h2>
          <Link href="/admin/cms/payment-qr" className="rt-btn-primary text-xs py-2">
            + Add Payment QR
          </Link>
        </div>
        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th>Payment Option</th>
                <th>QR</th>
                <th>Status</th>
                <th className="w-56 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="py-8 text-center text-sm text-slate-400">Loading...</td></tr>
              ) : data.paymentQrs.length > 0 ? data.paymentQrs.map((q, idx) => (
                <tr key={q.id}>
                  <td className="font-medium">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy">{q.method}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <ImageThumb src={q.qrImageUrl} alt={q.method} />
                      <span className="text-xs text-slate-500 max-w-[180px] truncate">{q.qrImageUrl}</span>
                    </div>
                  </td>
                  <td>
                    <span className={q.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {q.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="text-center">
                    {actionButtons(
                      () => openModal({ mode: "view", section: "qr", item: q }),
                      () => openModal({ mode: "edit", section: "qr", item: q }),
                      () => setDeleteTarget({ endpoint: `/cms/payment-qrs/${q.id}`, label: "Payment QR", itemName: q.method })
                    )}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={5} className="py-8 text-center text-sm text-slate-400">No payment QRs yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Support Policy */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-brand-navy">Support Policy</h2>
          <Link href="/admin/cms/support-policy" className="rt-btn-primary text-xs py-2">
            + Add Policy
          </Link>
        </div>
        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th>Policy</th>
                <th>Category</th>
                <th>Status</th>
                <th className="w-56 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="py-8 text-center text-sm text-slate-400">Loading...</td></tr>
              ) : data.policies.length > 0 ? data.policies.map((p, idx) => (
                <tr key={p.id}>
                  <td className="font-medium">{idx + 1}</td>
                  <td>
                    <p className="font-semibold text-brand-navy">{p.title}</p>
                    <p className="text-xs text-slate-500 max-w-sm truncate">{p.description}</p>
                  </td>
                  <td>
                    <span className="rt-badge-outline">{p.category}</span>
                  </td>
                  <td>
                    <span className={p.status === "PUBLISHED" ? "rt-badge-solid" : "rt-badge-outline"}>
                      {p.status}
                    </span>
                  </td>
                  <td className="text-center">
                    {actionButtons(
                      () => openModal({ mode: "view", section: "policy", item: p }),
                      () => openModal({ mode: "edit", section: "policy", item: p }),
                      () => setDeleteTarget({ endpoint: `/cms/policies/${p.id}`, label: "Support Policy", itemName: p.title })
                    )}
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={5} className="py-8 text-center text-sm text-slate-400">No policies yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* View / Edit Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-brand-navy capitalize">
                {modal.mode} {modal.section}
              </h3>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal.mode === "view" ? (
              <div className="space-y-2 text-sm text-slate-700">
                {Object.entries(modal.item)
                  .filter(([k]) => k !== "id")
                  .map(([key, value]) => (
                    <div key={key} className="grid grid-cols-[130px_1fr] gap-2 py-1 border-b border-slate-50">
                      <span className="font-semibold text-slate-500 capitalize">{key}</span>
                      <span className="break-all">{String(value ?? "-")}</span>
                    </div>
                  ))}
                {modal.section === "qr" && (
                  <div className="pt-3 flex justify-center">
                    <ImageThumb src={modal.item.qrImageUrl} alt={modal.item.method} />
                  </div>
                )}
                {modal.section === "social" && (
                  <div className="pt-3 flex justify-center">
                    <ImageThumb src={modal.item.iconUrl} alt={modal.item.platformName} />
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="space-y-3 text-sm">
                {modal.section === "contact" && (
                  <>
                    <input value={String(draft.email ?? "")} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="Email" className="rt-input w-full" required />
                    <input value={String(draft.phone ?? "")} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="Phone" className="rt-input w-full" required />
                    <input value={String(draft.address ?? "")} onChange={(e) => setDraft({ ...draft, address: e.target.value })} placeholder="Address" className="rt-input w-full" required />
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={Boolean(draft.isActive)} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} /> Active
                    </label>
                  </>
                )}
                {modal.section === "social" && (
                  <>
                    <input value={String(draft.platformName ?? "")} onChange={(e) => setDraft({ ...draft, platformName: e.target.value })} placeholder="Platform" className="rt-input w-full" required />
                    <input value={String(draft.url ?? "")} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="URL" className="rt-input w-full" required />
                    <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-brand-bg">
                      <ImageThumb src={String(draft.iconUrl ?? "")} alt="Social Icon Preview" />
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50">
                        <Upload className="h-3.5 w-3.5" />
                        {uploading ? "Uploading..." : "Upload .webp Icon"}
                        <input
                          type="file"
                          accept=".webp,image/webp"
                          className="hidden"
                          onChange={(e) => void handleModalImageUpload(e.target.files?.[0], "social", "iconUrl")}
                        />
                      </label>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={Boolean(draft.isActive)} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} /> Active
                    </label>
                  </>
                )}
                {modal.section === "qr" && (
                  <>
                    <select value={String(draft.method ?? "ESEWA")} onChange={(e) => setDraft({ ...draft, method: e.target.value })} className="rt-input w-full">
                      <option value="ESEWA">ESEWA</option>
                      <option value="KHALTI">KHALTI</option>
                      <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                      <option value="MOBILE_BANKING">MOBILE_BANKING</option>
                      <option value="COD">COD</option>
                    </select>
                    <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-brand-bg">
                      <ImageThumb src={String(draft.qrImageUrl ?? "")} alt="QR Preview" />
                      <div className="space-y-1">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50">
                          <Upload className="h-3.5 w-3.5" />
                          {uploading ? "Uploading..." : "Upload New QR (.webp)"}
                          <input
                            type="file"
                            accept=".webp,image/webp"
                            className="hidden"
                            onChange={(e) => void handleModalImageUpload(e.target.files?.[0], "qr", "qrImageUrl")}
                          />
                        </label>
                        <p className="text-[11px] text-slate-500">Strictly .webp format · Max 4 MB.</p>
                      </div>
                    </div>
                    <input value={String(draft.qrImageUrl ?? "")} onChange={(e) => setDraft({ ...draft, qrImageUrl: e.target.value })} placeholder="QR Image URL" className="rt-input w-full text-xs" required />
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input type="checkbox" checked={Boolean(draft.isActive)} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} /> Active
                    </label>
                  </>
                )}
                {modal.section === "policy" && (
                  <>
                    <input value={String(draft.title ?? "")} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Title" className="rt-input w-full" required />
                    <textarea value={String(draft.description ?? "")} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Description" rows={2} className="rt-input w-full" required />
                    <textarea value={String(draft.content ?? "")} onChange={(e) => setDraft({ ...draft, content: e.target.value })} placeholder="Content" rows={4} className="rt-input w-full" required />
                    <select value={String(draft.status ?? "DRAFT")} onChange={(e) => setDraft({ ...draft, status: e.target.value })} className="rt-input w-full">
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="UNPUBLISHED">UNPUBLISHED</option>
                    </select>
                  </>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancel</button>
                  <button type="submit" disabled={saving || uploading} className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50">
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Dialog (Move to 30-day Trash) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-10 w-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-brand-navy">Move to Trash?</h3>
                  <p className="text-xs text-slate-500">
                    <strong>{deleteTarget.itemName}</strong> ({deleteTarget.label})
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setDeleteTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400">
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-slate-600 bg-amber-50 border border-amber-200 rounded-lg p-3">
              This item will be moved to <strong>Trash</strong> and automatically removed after <strong>30 days</strong>. You can recover it anytime before then.
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void confirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? "Moving..." : "Move to Trash"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
