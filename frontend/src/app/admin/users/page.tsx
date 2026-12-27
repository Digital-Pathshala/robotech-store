"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

interface CustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  school?: string | null;
  createdAt?: string;
  _count?: { orders: number; inquiries: number };
}

export default function AdminUsersListPage() {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("ALL");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [viewItem, setViewItem] = useState<CustomerRow | null>(null);
  const [editItem, setEditItem] = useState<CustomerRow | null>(null);
  const [deleteItem, setDeleteItem] = useState<CustomerRow | null>(null);
  const [draft, setDraft] = useState({ fullName: "", email: "", phone: "", school: "", address: "" });
  const [saving, setSaving] = useState(false);

  const loadCustomers = () => {
    apiFetch<{ users: CustomerRow[] }>("/users")
      .then((res) => setCustomers(res.users))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const openEdit = (c: CustomerRow) => {
    setOpenMenuId(null);
    setEditItem(c);
    setDraft({
      fullName: c.fullName,
      email: c.email,
      phone: c.phone || "",
      school: c.school || "",
      address: c.address || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    try {
      await apiFetch(`/users/${editItem.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: draft.fullName.trim(),
          email: draft.email.trim(),
          phone: draft.phone.trim() || null,
          school: draft.school.trim() || null,
          address: draft.address.trim() || null,
        }),
      });
      showToast({
        type: "success",
        title: "Customer Updated",
        message: `${draft.fullName.trim()}'s details have been updated.`,
      });
      setEditItem(null);
      loadCustomers();
    } catch (err) {
      showToast({
        type: "error",
        title: "Update Failed",
        message: (err as Error).message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      await apiFetch(`/users/${deleteItem.id}`, { method: "DELETE" });
      showToast({
        type: "success",
        title: "Customer Deleted",
        message: `${deleteItem.fullName}'s account has been removed.`,
      });
      setDeleteItem(null);
      loadCustomers();
    } catch (err) {
      showToast({
        type: "error",
        title: "Cannot Delete Customer",
        message: (err as Error).message,
      });
      setDeleteItem(null);
    } finally {
      setSaving(false);
    }
  };

  const schools = Array.from(
    new Set(customers.map((c) => c.school?.trim()).filter(Boolean) as string[])
  );

  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch =
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q);
    const matchSchool = schoolFilter === "ALL" || (c.school || "") === schoolFilter;
    return matchSearch && matchSchool;
  });

  return (
    <div className="space-y-5 page-enter" onClick={() => openMenuId && setOpenMenuId(null)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Customers</h1>
        <Link href="/admin/users/add" className="rt-btn-primary">
          + Add Customer
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customers..."
          className="rt-input w-56"
        />
        <select
          value={schoolFilter}
          onChange={(e) => setSchoolFilter(e.target.value)}
          className="rt-input text-slate-600"
        >
          <option value="ALL">All Schools</option>
          {schools.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
          {error}
        </p>
      )}

      <div className="rt-table-wrap overflow-visible">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Customer</th>
              <th>Phone</th>
              <th>School</th>
              <th>Address</th>
              <th>Orders</th>
              <th className="w-20 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? (
              filtered.map((c, idx) => (
                <tr key={c.id}>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td>
                    <p className="font-semibold text-brand-navy">{c.fullName}</p>
                    <p className="text-xs text-slate-500">{c.email}</p>
                  </td>
                  <td>{c.phone || "-"}</td>
                  <td>{c.school || "-"}</td>
                  <td>{c.address || "-"}</td>
                  <td>
                    <span className={(c._count?.orders ?? 0) > 0 ? "rt-badge-solid" : "rt-badge-outline"}>
                      {c._count?.orders ?? 0} orders
                    </span>
                  </td>
                  <td className="text-center relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setOpenMenuId(openMenuId === c.id ? null : c.id)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                      aria-label={`Actions for ${c.fullName}`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {openMenuId === c.id && (
                      <div className="absolute right-4 top-10 z-30 w-36 bg-white rounded-xl border border-slate-200 shadow-lg py-1 text-left">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setViewItem(c);
                          }}
                          className="w-full px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        >
                          <Eye className="h-3.5 w-3.5" /> View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="w-full px-3 py-2 text-xs font-medium text-brand-primary hover:bg-blue-50 flex items-center gap-2"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            setDeleteItem(c);
                          }}
                          className="w-full px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-slate-400">
                  {loaded ? "No customers found." : "Loading customers..."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* View Customer Modal */}
      {viewItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-brand-navy">Customer Details</h3>
              <button type="button" onClick={() => setViewItem(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <p><span className="inline-block w-24 text-slate-500">Name</span><strong className="text-brand-navy">{viewItem.fullName}</strong></p>
              <p><span className="inline-block w-24 text-slate-500">Email</span>{viewItem.email}</p>
              <p><span className="inline-block w-24 text-slate-500">Phone</span>{viewItem.phone || "-"}</p>
              <p><span className="inline-block w-24 text-slate-500">School</span>{viewItem.school || "-"}</p>
              <p><span className="inline-block w-24 text-slate-500">Address</span>{viewItem.address || "-"}</p>
              <p><span className="inline-block w-24 text-slate-500">Orders</span>{viewItem._count?.orders ?? 0}</p>
              <p><span className="inline-block w-24 text-slate-500">Inquiries</span>{viewItem._count?.inquiries ?? 0}</p>
              {viewItem.createdAt && (
                <p><span className="inline-block w-24 text-slate-500">Joined</span>{new Date(viewItem.createdAt).toLocaleDateString()}</p>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => setViewItem(null)} className="px-4 py-2 rounded-lg bg-brand-navy text-white text-xs font-semibold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-brand-navy">Edit Customer</h3>
              <button type="button" onClick={() => setEditItem(null)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3 text-sm">
              <input required value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} placeholder="Full Name" className="rt-input w-full" />
              <input required type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="Email" className="rt-input w-full" />
              <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="Phone Number" className="rt-input w-full" />
              <input value={draft.school} onChange={(e) => setDraft({ ...draft, school: e.target.value })} placeholder="School / Institute" className="rt-input w-full" />
              <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} placeholder="Address" className="rt-input w-full" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditItem(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50">
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Customer Confirmation Dialog */}
      {deleteItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-brand-navy">Delete Customer?</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Are you sure you want to remove <strong>{deleteItem.fullName}</strong> ({deleteItem.email})?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteItem(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">Cancel</button>
              <button type="button" disabled={saving} onClick={() => void handleConfirmDelete()} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50">
                {saving ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
