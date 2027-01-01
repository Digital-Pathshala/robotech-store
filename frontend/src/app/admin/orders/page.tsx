"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, Maximize2, Package, Search, User, X } from "lucide-react";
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
  user?: {
    id?: string;
    name?: string;
    avatarUrl?: string | null;
  } | null;
  payments?: {
    id?: string;
    method?: string;
    status?: string;
    transactionId?: string | null;
    screenshotUrl?: string | null;
    paidAt?: string | null;
    createdAt?: string;
  }[];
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

function getPaymentScreenshotUrl(order: OrderDetail): string | null {
  const payment = order.payments?.[0];
  if (payment?.screenshotUrl) return payment.screenshotUrl;
  if (payment?.transactionId && /^(https?:\/\/|\/|data:image\/)/.test(payment.transactionId)) {
    return payment.transactionId;
  }
  return null;
}

function formatPaymentTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const idParam = searchParams.get("id");

  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(idParam);
  const [activeImageUrl, setActiveImageUrl] = useState("");
  const [enlargedImage, setEnlargedImage] = useState<{ url: string; title: string } | null>(null);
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
    const urls = current.items.flatMap((i) => (i.product?.media ?? []).map((m) => m.url)).filter(Boolean);
    return Array.from(new Set(urls));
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
    const paymentScreenshotUrl = getPaymentScreenshotUrl(current);
    const paymentTimestamp =
      current.payments?.[0]?.paidAt || current.payments?.[0]?.createdAt || current.createdAt;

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
          {/* Main image + unique thumbnails only */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="aspect-square rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden">
              {activeImageUrl ? (
                <img src={activeImageUrl} alt={current.orderNumber} className="h-full w-full object-contain p-3" />
              ) : (
                <Package className="h-14 w-14" />
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {gallery.map((url, i) => (
                  <button
                    key={`${url}-${i}`}
                    type="button"
                    onClick={() => setActiveImageUrl(url)}
                    className={`h-16 w-16 rounded-lg border-2 overflow-hidden bg-white shrink-0 ${
                      activeImageUrl === url ? "border-black" : "border-slate-200"
                    }`}
                  >
                    <img src={url} alt={`Product image ${i + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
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
            <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start justify-between gap-4 text-sm">
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold pb-1">Customer Details</h2>
                <p>Name: {current.customerName}</p>
                <p>Email: {current.customerEmail}</p>
                <p>Phone: {current.customerPhone}</p>
                <p>Address: {current.addressLine}</p>
              </div>
              {current.user?.avatarUrl ? (
                <img
                  src={current.user.avatarUrl}
                  alt={current.customerName}
                  className="h-14 w-14 rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100"
                />
              ) : (
                <span className="h-14 w-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                  <User className="h-7 w-7 text-slate-600" />
                </span>
              )}
            </div>

            {/* Payment Screenshot card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 text-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <h2 className="text-lg font-bold">Payment Screenshot</h2>
                <span className="text-xs font-medium text-slate-600">
                  {formatDisplayDate(paymentTimestamp, dateMode)}
                  {formatPaymentTime(paymentTimestamp) ? ` • ${formatPaymentTime(paymentTimestamp)}` : ""}
                </span>
              </div>
              {paymentScreenshotUrl ? (
                <button
                  type="button"
                  onClick={() =>
                    setEnlargedImage({
                      url: paymentScreenshotUrl,
                      title: `Payment Screenshot - ${current.orderNumber}`,
                    })
                  }
                  className="group relative h-36 w-56 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 block"
                >
                  <img
                    src={paymentScreenshotUrl}
                    alt={`Payment screenshot for ${current.orderNumber}`}
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Maximize2 className="h-6 w-6" />
                  </span>
                </button>
              ) : (
                <p className="text-sm text-slate-500">No payment screenshot uploaded.</p>
              )}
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
        {enlargedImage && (
          <div
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
            onClick={() => setEnlargedImage(null)}
          >
            <div
              className="relative bg-white rounded-2xl p-4 max-w-4xl max-h-[90vh] w-full flex flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-base text-brand-navy truncate">{enlargedImage.title}</h3>
                <button
                  type="button"
                  onClick={() => setEnlargedImage(null)}
                  className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                  aria-label="Close enlarged image"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-auto flex items-center justify-center">
                <img
                  src={enlargedImage.url}
                  alt={enlargedImage.title}
                  className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg"
                />
              </div>
            </div>
          </div>
        )}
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
              <th className="text-center">Payment Screenshot</th>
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
              <tr><td colSpan={13} className="py-12 text-center"><Spinner size="lg" /></td></tr>
            ) : filtered.length > 0 ? (
              filtered.map((order, idx) => {
                const first = order.items[0];
                const screenshotUrl = getPaymentScreenshotUrl(order);
                return (
                  <tr key={order.id}>
                    <td>{idx + 1}</td>
                    <td className="whitespace-nowrap">{order.orderNumber}</td>
                    <td className="max-w-[200px] truncate">{order.items.map((i) => i.productName).join(", ")}</td>
                    <td>{order.customerName}</td>
                    <td>{order.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td>{inferUnit(first?.product?.type)}</td>
                    <td className="text-center">
                      {screenshotUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setEnlargedImage({
                              url: screenshotUrl,
                              title: `Payment Screenshot - ${order.orderNumber}`,
                            })
                          }
                          className="group relative inline-flex h-10 w-10 rounded-lg border border-slate-200 overflow-hidden bg-slate-50 align-middle"
                          aria-label={`Enlarge payment screenshot for ${order.orderNumber}`}
                        >
                          <img
                            src={screenshotUrl}
                            alt={`Payment ${order.orderNumber}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Maximize2 className="h-4 w-4" />
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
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
              <tr><td colSpan={13} className="py-10 text-center text-sm">No orders found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {enlargedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setEnlargedImage(null)}
        >
          <div
            className="relative bg-white rounded-2xl p-4 max-w-4xl max-h-[90vh] w-full flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base text-brand-navy truncate">{enlargedImage.title}</h3>
              <button
                type="button"
                onClick={() => setEnlargedImage(null)}
                className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                aria-label="Close enlarged image"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto flex items-center justify-center">
              <img
                src={enlargedImage.url}
                alt={enlargedImage.title}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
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
