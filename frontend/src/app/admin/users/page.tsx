"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus, Search, User } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/Spinner";
import { ConfirmDeleteModal, Modal } from "@/components/Modal";
import { DateModeSelector } from "@/components/DateModeSelector";
import { formatDisplayDate, matchesDateFilter, type DateMode } from "@/lib/date-utils";
import { formatRs } from "@/lib/catalog-data";

interface CustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  school?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  totalCarts?: number;
  totalPayments?: number;
  _count?: { orders: number; inquiries: number };
}

export default function AdminUsersListPage() {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("NP");

  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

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
      showToast({ type: "success", title: "Customer Updated", message: `${draft.fullName.trim()} updated.` });
      setEditItem(null);
      loadCustomers();
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteItem) return;
    setSaving(true);
    try {
      await apiFetch(`/users/${deleteItem.id}`, { method: "DELETE" });
      showToast({ type: "success", title: "Customer Deleted", message: `${deleteItem.fullName} removed.` });
      setDeleteItem(null);
      loadCustomers();
    } catch (err) {
      showToast({ type: "error", title: "Cannot Delete Customer", message: (err as Error).message });
      setDeleteItem(null);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "WITH_ORDERS" ? (c._count?.orders ?? 0) > 0 : (c._count?.orders ?? 0) === 0);
      const matchDate = matchesDateFilter(c.createdAt, dateFilter);
      return matchSearch && matchStatus && matchDate;
    });
  }, [customers, search, statusFilter, dateFilter]);

  return (
    <div className="space-y-5 w-full page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Customers</h1>
        <div className="flex items-center gap-2">
          <DateModeSelector value={dateMode} onChange={setDateMode} />
          <Link href="/admin/users/add" className="rt-btn-primary">
            <Plus className="h-4 w-4" />
            Add
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2">
          <Search className="h-4 w-4 mr-2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers"
            className="text-sm outline-none bg-transparent w-48"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rt-input">
          <option value="ALL">All Status</option>
          <option value="WITH_ORDERS">With Orders</option>
          <option value="NO_ORDERS">No Orders</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rt-input"
        />
      </div>

      {error && (
        <p className="text-sm bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>
      )}

      <div className="rt-table-wrap">
        <table className="rt-table min-w-[1050px]">
          <thead>
            <tr>
              <th className="w-14">S.N</th>
              <th>Customer Name</th>
              <th>Email</th>
              <th>Address</th>
              <th>Login Type</th>
              <th>Phone</th>
              <th>Joined Date</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {!loaded ? (
              <tr>
                <td colSpan={8} className="py-12 text-center"><Spinner size="lg" /></td>
              </tr>
            ) : filtered.length > 0 ? (
              filtered.map((c, idx) => (
                <tr key={c.id}>
                  <td>{idx + 1}</td>
                  <td>{c.fullName}</td>
                  <td>{c.email}</td>
                  <td>{c.address || "-"}</td>
                  <td>Email</td>
                  <td>{c.phone || "-"}</td>
                  <td className="whitespace-nowrap">{formatDisplayDate(c.createdAt, dateMode)}</td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setViewItem(c)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="View customer"
                        aria-label="View customer"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="Edit customer"
                        aria-label="Edit customer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteItem(c)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="Delete customer"
                        aria-label="Delete customer"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm">No customers found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {viewItem && (
        <Modal title="Customer Details" onClose={() => setViewItem(null)}>
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="h-14 w-14 rounded-full border border-slate-200 bg-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                {viewItem.avatarUrl ? (
                  <img src={viewItem.avatarUrl} alt={viewItem.fullName} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-6 w-6" />
                )}
              </div>
              <div>
                <p className="text-base">{viewItem.fullName}</p>
                <p className="text-xs">{viewItem.email}</p>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              <div className="py-2 flex justify-between"><span>Name</span><span>{viewItem.fullName}</span></div>
              <div className="py-2 flex justify-between"><span>Email</span><span>{viewItem.email}</span></div>
              <div className="py-2 flex justify-between"><span>Address</span><span>{viewItem.address || "-"}</span></div>
              <div className="py-2 flex justify-between"><span>Phone</span><span>{viewItem.phone || "-"}</span></div>
              <div className="py-2 flex justify-between"><span>School</span><span>{viewItem.school || "-"}</span></div>
              <div className="py-2 flex justify-between"><span>Total orders</span><span>{viewItem._count?.orders ?? 0}</span></div>
              <div className="py-2 flex justify-between"><span>Total carts</span><span>{viewItem.totalCarts ?? 0}</span></div>
              <div className="py-2 flex justify-between"><span>Total inquiries</span><span>{viewItem._count?.inquiries ?? 0}</span></div>
              <div className="py-2 flex justify-between"><span>Total payments</span><span>{formatRs(viewItem.totalPayments ?? 0)}</span></div>
              <div className="py-2 flex justify-between"><span>Join date</span><span>{formatDisplayDate(viewItem.createdAt, dateMode)}</span></div>
            </div>
          </div>
        </Modal>
      )}

      {editItem && (
        <Modal title="Edit Customer" onClose={() => setEditItem(null)}>
          <form onSubmit={handleSaveEdit} className="space-y-3 text-sm">
            <input required value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} placeholder="Full Name" className="rt-input w-full" />
            <input required type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} placeholder="Email" className="rt-input w-full" />
            <input value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="Phone Number" className="rt-input w-full" />
            <input value={draft.school} onChange={(e) => setDraft({ ...draft, school: e.target.value })} placeholder="School / Institute" className="rt-input w-full" />
            <input value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} placeholder="Address" className="rt-input w-full" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditItem(null)} className="px-4 py-2 rounded-lg border border-black text-xs">Cancel</button>
              <button type="submit" disabled={saving} className="rt-btn-primary text-xs py-2 min-w-[116px] justify-center">
                {saving ? <Spinner size="sm" /> : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteItem && (
        <ConfirmDeleteModal
          label={deleteItem.fullName}
          busy={saving}
          onCancel={() => setDeleteItem(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
