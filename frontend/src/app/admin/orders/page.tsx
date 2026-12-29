"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, Package, Search, User } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { Spinner, CenteredSpinner } from "@/components/Spinner";
import { formatRs } from "@/lib/catalog-data";
import { DateModeSelector } from "@/components/DateModeSelector";
import { formatDisplayDate, inferUnit, matchesDateFilter, type DateMode } from "@/lib/date-utils";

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
  items: {
    productName: string;
    quantity: number;
    unitPrice: string | number;
    lineTotal: string | number;
    product?: {
      type?: string;
      media?: { url: string; isPrimary?: boolean }[];
    } | null;
  }[];
}

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const idParam = searchParams.get("id");

  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(idParam);
  const [activeImageUrl, setActiveImageUrl] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("NP");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<{ orders: OrderDetail[] }>("/commerce/orders")
      .then((res) => setOrders(res.orders))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (idParam) setSelectedId(idParam);
  }, [idParam]);

  const current = orders.find((o) => o.id === selectedId) ?? null;
  const gallery = useMemo(() => {
    if (!current) return [];
    return current.items.flatMap((i) => (i.product?.media ?? []).map((m) => m.url)).filter(Boolean);
  }, [current]);

  useEffect(() => {
    setActiveImageUrl(gallery[0] || "");
  }, [gallery.join("|")]);

  const handleUpdateStatus = async (status: "CONFIRMED" | "CANCELLED") => {
    if (!current) return;
    setBusy(true);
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
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.items.some((i) => i.productName.toLowerCase().includes(q));
      const matchStatus = statusFilter === "ALL" || o.status === statusFilter;
      const matchDate = matchesDateFilter(o.createdAt, dateFilter);
      return matchSearch && matchStatus && matchDate;
    });
  }, [orders, search, statusFilter, dateFilter]);

  if (current) {
    const itemTotal = Number(current.subtotal);
    const delivery = Number(current.deliveryCharge);
    const discount = Number(current.discountTotal);
    const subAmount = Math.max(0, itemTotal + delivery - discount);
    const vat = Number(current.vatAmount);
    const tax = 0;
    const grand = Number(current.grandTotal);
    const qty = current.items.reduce((s, i) => s + i.quantity, 0);
    const thumbs = gallery.slice(0, 4);

    return (
      <div className="space-y-6 w-full page-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Order Details: {current.orderNumber}</h1>
            <span className={current.status === "CONFIRMED" || current.status === "DELIVERED" ? "rt-badge-solid" : "rt-badge-outline"}>
              {current.status}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <DateModeSelector value={dateMode} onChange={setDateMode} />
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-black bg-white text-sm"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* 4 thumbnails + main image */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="aspect-square rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden">
              {activeImageUrl ? (
                <img src={activeImageUrl} alt={current.orderNumber} className="h-full w-full object-contain p-3" />
              ) : (
                <Package className="h-14 w-14" />
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[0, 1, 2, 3].map((i) =>
                thumbs[i] ? (
                  <button
                    key={`${thumbs[i]}-${i}`}
                    type="button"
                    onClick={() => setActiveImageUrl(thumbs[i])}
                    className={`aspect-square rounded-lg border-2 overflow-hidden bg-white ${
                      activeImageUrl === thumbs[i] ? "border-black" : "border-slate-200"
                    }`}
                  >
                    <img src={thumbs[i]} alt={`Thumbnail ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ) : (
                  <div key={`empty-${i}`} className="aspect-square rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center">
                    <Package className="h-5 w-5" />
                  </div>
                )
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            {/* Product details card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 text-sm">
              <h2 className="text-lg font-bold border-b border-slate-100 pb-2">Product Details</h2>
              {current.items.map((item, idx) => (
                <div key={idx} className="flex justify-between py-1">
                  <span>{item.productName} × {item.quantity} ({inferUnit(item.product?.type)})</span>
                  <span>{formatRs(Number(item.lineTotal))}</span>
                </div>
              ))}
            </div>

            {/* Customer details card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 flex justify-between gap-4 text-sm">
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold pb-1">Customer Details</h2>
                <p>Name: {current.customerName}</p>
                <p>Email: {current.customerEmail}</p>
                <p>Phone: {current.customerPhone}</p>
                <p>Address: {current.addressLine}</p>
              </div>
              <span className="h-12 w-12 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                <User className="h-6 w-6" />
              </span>
            </div>

            {/* Calculations card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 text-sm space-y-2">
              <h2 className="text-lg font-bold border-b border-slate-100 pb-2">Calculations</h2>
              <div className="flex justify-between"><span>Price</span><span>{formatRs(Number(current.items[0]?.unitPrice ?? 0))}</span></div>
              <div className="flex justify-between"><span>Qty</span><span>{qty}</span></div>
              <div className="flex justify-between"><span>Delivery</span><span>{formatRs(delivery)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span>-{formatRs(discount)}</span></div>
              <div className="flex justify-between border-t border-slate-200 pt-2"><span>Sub amount</span><span>{formatRs(subAmount)}</span></div>
              <div className="flex justify-between"><span>VAT</span><span>{formatRs(vat)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatRs(tax)}</span></div>
              <div className="flex justify-between border-t border-black pt-2 text-base">
                <span>Grand amount</span>
                <span>{formatRs(grand)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleUpdateStatus("CONFIRMED")}
                className="rt-btn-primary min-w-[130px] justify-center"
              >
                {busy ? <Spinner size="sm" /> : "Confirm order"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleUpdateStatus("CANCELLED")}
                className="px-5 py-2.5 rounded-lg border border-black bg-red-100 text-sm min-w-[120px] inline-flex items-center justify-center"
              >
                {busy ? <Spinner size="sm" /> : "Cancel order"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
        <DateModeSelector value={dateMode} onChange={setDateMode} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2">
          <Search className="h-4 w-4 mr-2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search orders"
            className="text-sm outline-none bg-transparent w-48"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rt-input">
          <option value="ALL">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PROCESSING">Processing</option>
          <option value="SHIPPED">Shipped</option>
          <option value="DELIVERED">Delivered</option>
          <option value="CANCELLED">Cancelled</option>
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
        <table className="rt-table min-w-[1200px]">
          <thead>
            <tr>
              <th className="w-14">S.N</th>
              <th>Order No</th>
              <th>Items</th>
              <th>Customer Name</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Unit Price</th>
              <th>Amount</th>
              <th>Payment Method</th>
              <th>Status</th>
              <th>Order Date</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={12} className="py-12 text-center"><Spinner size="lg" /></td></tr>
            ) : filtered.length > 0 ? (
              filtered.map((order, idx) => {
                const first = order.items[0];
                return (
                  <tr key={order.id}>
                    <td>{idx + 1}</td>
                    <td className="whitespace-nowrap">{order.orderNumber}</td>
                    <td className="max-w-[200px] truncate">{order.items.map((i) => i.productName).join(", ")}</td>
                    <td>{order.customerName}</td>
                    <td>{order.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td>{inferUnit(first?.product?.type)}</td>
                    <td className="whitespace-nowrap">{first ? formatRs(Number(first.unitPrice)) : "-"}</td>
                    <td className="whitespace-nowrap">{formatRs(Number(order.grandTotal))}</td>
                    <td className="whitespace-nowrap">{order.paymentMethod}</td>
                    <td>
                      <span className={order.status === "CONFIRMED" || order.status === "DELIVERED" ? "rt-badge-solid" : "rt-badge-outline"}>
                        {order.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">{formatDisplayDate(order.createdAt, dateMode)}</td>
                    <td className="text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedId(order.id)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        aria-label={`View ${order.orderNumber}`}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr><td colSpan={12} className="py-10 text-center text-sm">No orders found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<CenteredSpinner className="py-16" />}>
      <AdminOrdersContent />
    </Suspense>
  );
}
