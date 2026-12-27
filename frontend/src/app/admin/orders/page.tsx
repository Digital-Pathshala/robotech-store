"use client";

import { useEffect, useState } from "react";
import { MoreHorizontal, Package, User } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { formatRs } from "@/lib/catalog-data";

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  subtotal: string | number;
  discountTotal: string | number;
  deliveryCharge: string | number;
  vatAmount: string | number;
  grandTotal: string | number;
  createdAt: string;
  items: { productName: string; quantity: number; unitPrice: string | number; lineTotal: string | number }[];
}

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ orders: OrderDetail[] }>("/commerce/orders")
      .then((res) => {
        setOrders(res.orders);
        if (res.orders.length > 0) setSelectedId(res.orders[0].id);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const current = orders.find((o) => o.id === selectedId) ?? null;

  const handleUpdateStatus = async (status: "CONFIRMED" | "CANCELLED") => {
    if (!current) return;
    try {
      await apiFetch(`/commerce/orders/${current.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === current.id ? { ...o, status } : o)));
      showToast({
        type: "success",
        title: "Order Updated",
        message: `Order ${current.orderNumber} updated to ${status}.`,
      });
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    }
  };

  const filtered = orders.filter((o) => {
    const matchSearch =
      o.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.customerName.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "ALL" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6 page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Orders</h1>
        {current && <span className="rt-badge-solid">{current.status}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search orders..."
          className="rt-input w-56"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rt-input text-slate-600"
        >
          <option value="ALL">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
          {error}
        </p>
      )}

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Order</th>
              <th>Payment</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Created</th>
              <th className="w-20 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">Loading orders...</td></tr>
            ) : filtered.length > 0 ? (
              filtered.map((order, idx) => (
                <tr
                  key={order.id}
                  onClick={() => setSelectedId(order.id)}
                  className={`cursor-pointer ${order.id === selectedId ? "!bg-blue-50/70" : ""}`}
                >
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td>
                    <p className="font-semibold text-brand-navy">{order.orderNumber}</p>
                    <p className="text-xs text-slate-500">{order.customerName}</p>
                  </td>
                  <td>{order.paymentMethod}</td>
                  <td className="font-semibold text-brand-navy">{formatRs(Number(order.grandTotal))}</td>
                  <td>
                    <span className={order.status === "CONFIRMED" || order.status === "DELIVERED" ? "rt-badge-solid" : "rt-badge-outline"}>
                      {order.status}
                    </span>
                  </td>
                  <td>
                    <p className="font-semibold text-slate-800">{new Date(order.createdAt).toLocaleDateString()}</p>
                    <p className="text-xs text-slate-500">{order.items.reduce((s, i) => s + i.quantity, 0)} items</p>
                  </td>
                  <td className="text-center">
                    <button
                      type="button"
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                      aria-label={`View ${order.orderNumber}`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr><td colSpan={7} className="py-10 text-center text-sm text-slate-400">No orders yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {current && (
        <div className="space-y-4">
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col gap-3">
              <div className="h-36 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center">
                <Package className="h-10 w-10 text-brand-primary" />
              </div>
              <div className="text-sm space-y-1">
                <h2 className="font-bold text-brand-navy">Items ({current.items.length})</h2>
                {current.items.map((item, idx) => (
                  <p key={idx} className="text-xs text-slate-600 flex justify-between">
                    <span>{item.productName} × {item.quantity}</span>
                    <span className="font-semibold text-brand-navy">{formatRs(Number(item.lineTotal))}</span>
                  </p>
                ))}
              </div>
            </div>

            <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm flex justify-between gap-4 text-sm">
              <div className="space-y-2">
                <h2 className="font-bold text-brand-navy mb-2">Customer Details</h2>
                <p><span className="text-slate-500 inline-block w-20">Name</span>{current.customerName}</p>
                <p><span className="text-slate-500 inline-block w-20">Email</span>{current.customerEmail}</p>
                <p><span className="text-slate-500 inline-block w-20">Phone</span>{current.customerPhone}</p>
                <p><span className="text-slate-500 inline-block w-20">Address</span>{current.addressLine}</p>
              </div>
              <div className="h-12 w-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                <User className="h-6 w-6 text-brand-primary" />
              </div>
            </div>

            <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm text-sm space-y-2">
              <h2 className="font-bold text-brand-navy mb-2">Calculations Details</h2>
              <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatRs(Number(current.subtotal))}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Delivery</span><span>{formatRs(Number(current.deliveryCharge))}</span></div>
              <div className="flex justify-between text-amber-600"><span>Discount</span><span>-{formatRs(Number(current.discountTotal))}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">VAT / Tax</span><span>{formatRs(Number(current.vatAmount))}</span></div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-base text-brand-navy">
                <span>Grand Total</span>
                <span>{formatRs(Number(current.grandTotal))}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => void handleUpdateStatus("CONFIRMED")}
              className="px-5 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700"
            >
              Confirm order
            </button>
            <button
              type="button"
              onClick={() => void handleUpdateStatus("CANCELLED")}
              className="px-5 py-2 rounded-lg border border-red-300 bg-white text-red-600 text-sm font-semibold hover:bg-red-50"
            >
              Cancel order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
