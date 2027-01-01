"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Eye, Maximize2, Package, Pencil, Search, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatRs } from "@/lib/catalog-data";
import {
  downloadOrderXlsx,
  openPrintablePdfInvoice,
  type PrintableInvoiceOrder,
} from "@/lib/invoice-export";
import {
  formatDisplayDate,
  inferUnit,
  matchesDateFilter,
  type DateMode,
} from "@/lib/date-utils";
import { DateModeSelector } from "@/components/DateModeSelector";
import { WireframeImageGallery } from "@/components/WireframeImageGallery";
import { ConfirmDeleteModal, Modal } from "@/components/Modal";
import { useToast } from "@/components/Toast";
import { CenteredSpinner, Spinner } from "@/components/Spinner";

const ONE_HOUR_MS = 60 * 60 * 1000;

interface OrderMedia {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
}

interface OrderItemRow {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: string | number;
  discountPercent: string | number;
  lineTotal: string | number;
  product?: {
    id: string;
    type?: string;
    sku?: string | null;
    category?: { name: string } | null;
    media?: OrderMedia[];
  } | null;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentMethod: "ESEWA" | "KHALTI" | "BANK_TRANSFER" | "MOBILE_BANKING" | "COD";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city?: string | null;
  deliveryNotes?: string | null;
  subtotal: string | number;
  discountTotal: string | number;
  deliveryCharge: string | number;
  vatAmount: string | number;
  grandTotal: string | number;
  invoice?: { invoiceNumber: string } | null;
  payments?: {
    id?: string;
    method?: string;
    status?: string;
    transactionId?: string | null;
    screenshotUrl?: string | null;
    paidAt?: string | null;
    createdAt?: string;
  }[];
  items: OrderItemRow[];
}

function getPaymentScreenshotUrl(order: OrderRow): string | null {
  const payment = order.payments?.[0];
  if (payment?.screenshotUrl) return payment.screenshotUrl;
  if (payment?.transactionId && /^(https?:\/\/|\/|data:image\/)/.test(payment.transactionId)) {
    return payment.transactionId;
  }
  return null;
}

function isWithinEditWindow(createdAt: string, nowMs: number): boolean {
  return nowMs - new Date(createdAt).getTime() <= ONE_HOUR_MS;
}

function OrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const viewParam = searchParams.get("view");
  const idParam = searchParams.get("id");

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [enlargedScreenshot, setEnlargedScreenshot] = useState<{ url: string; title: string } | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("NP");

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(idParam);
  const [downloadOpen, setDownloadOpen] = useState(false);

  const [editOrder, setEditOrder] = useState<OrderRow | null>(null);
  const [orderForm, setOrderForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    addressLine: "",
    city: "",
    deliveryNotes: "",
    paymentMethod: "COD" as OrderRow["paymentMethod"],
  });
  const [deleteTarget, setDeleteTarget] = useState<OrderRow | null>(null);
  const [busy, setBusy] = useState(false);

  const loadOrders = () => {
    apiFetch<{ orders: OrderRow[] }>("/commerce/orders")
      .then((res) => {
        setOrders(res.orders);
        setNowMs(Date.now());
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    loadOrders();
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (idParam) setSelectedOrderId(idParam);
  }, [idParam]);

  const isDetailView = viewParam === "detail";

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      for (const i of o.items) {
        if (i.product?.category?.name) set.add(i.product.category.name);
      }
    }
    return Array.from(set).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.items.some((i) => i.productName.toLowerCase().includes(q));
      const matchCat =
        categoryFilter === "all" ||
        order.items.some((i) => i.product?.category?.name === categoryFilter);
      const matchStatus = statusFilter === "all" || order.status === statusFilter;
      const matchDate = matchesDateFilter(order.createdAt, dateFilter);
      return matchSearch && matchCat && matchStatus && matchDate;
    });
  }, [orders, search, categoryFilter, statusFilter, dateFilter]);

  const detailOrder =
    orders.find((o) => o.id === selectedOrderId) || orders[0] || null;

  const toPrintable = (order: OrderRow): PrintableInvoiceOrder => ({
    orderNumber: order.orderNumber,
    invoiceNumber: order.invoice?.invoiceNumber,
    createdAt: order.createdAt,
    deliveryDate: null,
    displayOrderDate: formatDisplayDate(order.createdAt, dateMode),
    displayDeliveryDate: "-",
    courier: "Robotech-Store",
    status: order.status,
    paymentMethod: order.paymentMethod,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    addressLine: order.addressLine,
    subtotal: Number(order.subtotal),
    discountTotal: Number(order.discountTotal),
    deliveryCharge: Number(order.deliveryCharge),
    vatAmount: Number(order.vatAmount),
    taxAmount: 0,
    grandTotal: Number(order.grandTotal),
    items: order.items.map((i) => ({
      productName: i.productName,
      quantity: i.quantity,
      unit: inferUnit(i.product?.type),
      unitPrice: Number(i.unitPrice),
      discountPercent: Number(i.discountPercent),
      lineTotal: Number(i.lineTotal),
    })),
  });

  const openEdit = (order: OrderRow) => {
    setEditOrder(order);
    setOrderForm({
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      addressLine: order.addressLine,
      city: order.city ?? "",
      deliveryNotes: order.deliveryNotes ?? "",
      paymentMethod: order.paymentMethod,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOrder) return;
    setBusy(true);
    try {
      await apiFetch(`/commerce/orders/${editOrder.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          customerName: orderForm.customerName.trim(),
          customerEmail: orderForm.customerEmail.trim(),
          customerPhone: orderForm.customerPhone.trim(),
          addressLine: orderForm.addressLine.trim(),
          city: orderForm.city.trim() || null,
          deliveryNotes: orderForm.deliveryNotes.trim() || null,
          paymentMethod: orderForm.paymentMethod,
        }),
      });
      showToast({ type: "success", title: "Order Updated", message: "Order details updated." });
      setEditOrder(null);
      loadOrders();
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
      await apiFetch(`/commerce/orders/${deleteTarget.id}`, { method: "DELETE" });
      showToast({
        type: "success",
        title: "Order Deleted",
        message: `Order ${deleteTarget.orderNumber} deleted.`,
      });
      setDeleteTarget(null);
      loadOrders();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  if (isDetailView) {
    if (!loaded) {
      return <CenteredSpinner className="py-16" />;
    }
    if (!detailOrder) {
      return (
        <div className="space-y-4">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">Order details</h1>
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No orders found.
          </div>
        </div>
      );
    }

    const firstItem = detailOrder.items[0];
    const galleryImages = detailOrder.items.flatMap((i) =>
      (i.product?.media ?? []).map((m) => m.url)
    );
    const categoriesLabel =
      Array.from(
        new Set(
          detailOrder.items
            .map((i) => i.product?.category?.name)
            .filter((v): v is string => Boolean(v))
        )
      ).join(", ") || "-";
    const totalQty = detailOrder.items.reduce((s, i) => s + i.quantity, 0);
    const itemTotal = Number(detailOrder.subtotal);
    const deliveryCharge = Number(detailOrder.deliveryCharge);
    const discountTotal = Number(detailOrder.discountTotal);
    const subAmount = Math.max(0, itemTotal + deliveryCharge - discountTotal);
    const vatAmount = Number(detailOrder.vatAmount);
    const taxAmount = 0;
    const grandTotal = Number(detailOrder.grandTotal);

    return (
      <div className="space-y-6 w-full">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-3xl font-bold text-brand-navy">Order details</h1>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-semibold text-brand-navy">Order No: {detailOrder.orderNumber}</span>
              <span className="font-bold text-brand-primary">{formatRs(grandTotal)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <DateModeSelector value={dateMode} onChange={setDateMode} />
            <div className="relative">
              <button
                type="button"
                onClick={() => setDownloadOpen((v) => !v)}
                className="rt-btn-primary text-sm"
              >
                Download Invoice
                <ChevronDown className="h-4 w-4" />
              </button>
              {downloadOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl border border-slate-200 shadow-lg z-20 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadOpen(false);
                      openPrintablePdfInvoice(toPrintable(detailOrder));
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 font-medium"
                  >
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadOpen(false);
                      downloadOrderXlsx(toPrintable(detailOrder));
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 font-medium border-t border-slate-100"
                  >
                    Download Excel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <WireframeImageGallery
              images={galleryImages}
              alt={firstItem?.productName || detailOrder.orderNumber}
            />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-lg font-bold text-brand-navy border-b border-slate-100 pb-2">
                Summary
              </h2>
              <div className="grid grid-cols-2 gap-y-2.5 text-sm">
                <span className="text-slate-500">Order name</span>
                <span className="font-semibold text-brand-navy text-right">
                  {detailOrder.items.map((i) => i.productName).join(", ") || "-"}
                </span>
                <span className="text-slate-500">Category</span>
                <span className="font-medium text-right">{categoriesLabel}</span>
                <span className="text-slate-500">Qty</span>
                <span className="font-medium text-right">{totalQty}</span>
                <span className="text-slate-500">Unit</span>
                <span className="font-medium text-right">{inferUnit(firstItem?.product?.type)}</span>
                <span className="text-slate-500">Unit price</span>
                <span className="font-medium text-right">
                  {firstItem ? formatRs(Number(firstItem.unitPrice)) : "-"}
                </span>
                <span className="text-slate-500">Grand amount</span>
                <span className="font-bold text-brand-navy text-right">{formatRs(grandTotal)}</span>
                <span className="text-slate-500">Order Date</span>
                <span className="font-medium text-right">
                  {formatDisplayDate(detailOrder.createdAt, dateMode)}
                </span>
                <span className="text-slate-500">Delivery Date</span>
                <span className="font-medium text-right">-</span>
                <span className="text-slate-500">Courier</span>
                <span className="font-medium text-right">Robotech-Store</span>
                <span className="text-slate-500">Status</span>
                <span className="text-right">
                  <span
                    className={
                      detailOrder.status === "CONFIRMED" || detailOrder.status === "DELIVERED"
                        ? "rt-badge-solid"
                        : "rt-badge-outline"
                    }
                  >
                    {detailOrder.status}
                  </span>
                </span>
                <span className="text-slate-500 pt-2 border-t border-slate-100">Payment Screenshot</span>
                <div className="text-right pt-2 border-t border-slate-100 flex justify-end">
                  {getPaymentScreenshotUrl(detailOrder) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setEnlargedScreenshot({
                          url: getPaymentScreenshotUrl(detailOrder)!,
                          title: `Payment Screenshot - ${detailOrder.orderNumber}`,
                        })
                      }
                      className="group relative h-20 w-32 rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
                      aria-label={`Enlarge payment screenshot for ${detailOrder.orderNumber}`}
                    >
                      <img
                        src={getPaymentScreenshotUrl(detailOrder)!}
                        alt={`Payment screenshot for ${detailOrder.orderNumber}`}
                        className="h-full w-full object-contain"
                      />
                      <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <Maximize2 className="h-5 w-5" />
                      </span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">No screenshot uploaded</span>
                  )}
                </div>
              </div>
            </div>

            {enlargedScreenshot && (
              <div
                className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
                onClick={() => setEnlargedScreenshot(null)}
              >
                <div
                  className="relative bg-white rounded-2xl p-4 max-w-4xl max-h-[90vh] w-full flex flex-col gap-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-base text-brand-navy truncate">
                      {enlargedScreenshot.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEnlargedScreenshot(null)}
                      className="h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"
                      aria-label="Close enlarged image"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="flex-1 overflow-auto flex items-center justify-center">
                    <img
                      src={enlargedScreenshot.url}
                      alt={enlargedScreenshot.title}
                      className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2.5 text-sm">
              <h2 className="text-lg font-bold text-brand-navy border-b border-slate-100 pb-2">
                Calculations
              </h2>
              <div className="flex justify-between">
                <span className="text-slate-600">Item total</span>
                <span className="font-medium">{formatRs(itemTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Delivery charges</span>
                <span className="font-medium">{formatRs(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between text-amber-700">
                <span>Discount</span>
                <span className="font-medium">-{formatRs(discountTotal)}</span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between">
                <span className="text-slate-700 font-semibold">Sub amount</span>
                <span className="font-semibold">{formatRs(subAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">VAT</span>
                <span className="font-medium">{formatRs(vatAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Tax</span>
                <span className="font-medium">{formatRs(taxAmount)}</span>
              </div>
              <div className="border-t border-slate-900 pt-2 flex justify-between text-base font-bold text-brand-navy">
                <span>Grand amount</span>
                <span>{formatRs(grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold text-brand-navy">Orders</h1>
        <DateModeSelector value={dateMode} onChange={setDateMode} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2">
          <Search className="h-4 w-4 text-slate-400 mr-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search orders"
            className="text-sm outline-none bg-transparent w-48"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rt-input"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rt-input"
        >
          <option value="all">All Status</option>
          <option value="PENDING">PENDING</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="SHIPPED">SHIPPED</option>
          <option value="DELIVERED">DELIVERED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rt-input"
        />
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
          {error}
        </div>
      )}

      <div className="rt-table-wrap">
        <table className="rt-table min-w-[1200px]">
          <thead>
            <tr>
              <th className="w-14">S.N</th>
              <th>Order No</th>
              <th>Items</th>
              <th>Category</th>
              <th>Component Image</th>
              <th className="text-center">Payment Screenshot</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Unit Price</th>
              <th>Grand Amount</th>
              <th>Payment Method</th>
              <th>Status</th>
              <th>Order Date</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {!loaded ? (
              <tr>
                <td colSpan={14} className="py-12 text-center">
                  <Spinner size="lg" />
                </td>
              </tr>
            ) : filteredOrders.length > 0 ? (
              filteredOrders.map((order, idx) => {
                const firstItem = order.items[0];
                const imgUrl = firstItem?.product?.media?.[0]?.url;
                const screenshotUrl = getPaymentScreenshotUrl(order);
                const editable = isWithinEditWindow(order.createdAt, nowMs);
                const catNames =
                  Array.from(
                    new Set(
                      order.items
                        .map((i) => i.product?.category?.name)
                        .filter((v): v is string => Boolean(v))
                    )
                  ).join(", ") || "-";
                const totalQty = order.items.reduce((s, i) => s + i.quantity, 0);

                return (
                  <tr key={order.id}>
                    <td className="font-medium text-slate-700">{idx + 1}</td>
                    <td className="font-semibold text-brand-navy whitespace-nowrap">{order.orderNumber}</td>
                    <td className="max-w-[200px] truncate" title={order.items.map((i) => i.productName).join(", ")}>
                      {order.items.map((i) => i.productName).join(", ")}
                    </td>
                    <td>{catNames}</td>
                    <td>
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={firstItem?.productName || "Product"}
                          className="h-10 w-10 rounded-md object-cover border border-slate-200"
                        />
                      ) : (
                        <span className="h-10 w-10 rounded-md bg-slate-100 border border-slate-200 inline-flex items-center justify-center">
                          <Package className="h-4 w-4 text-slate-400" />
                        </span>
                      )}
                    </td>
                    <td className="text-center">
                      {screenshotUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setEnlargedScreenshot({
                              url: screenshotUrl,
                              title: `Payment Screenshot - ${order.orderNumber}`,
                            })
                          }
                          className="group relative inline-flex h-10 w-10 rounded-md border border-slate-200 overflow-hidden bg-slate-50 align-middle"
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
                    <td>{totalQty}</td>
                    <td>{inferUnit(firstItem?.product?.type)}</td>
                    <td className="whitespace-nowrap">
                      {firstItem ? formatRs(Number(firstItem.unitPrice)) : "-"}
                    </td>
                    <td className="font-semibold text-brand-navy whitespace-nowrap">
                      {formatRs(Number(order.grandTotal))}
                    </td>
                    <td className="whitespace-nowrap">{order.paymentMethod}</td>
                    <td>
                      <span
                        className={
                          order.status === "CONFIRMED" || order.status === "DELIVERED"
                            ? "rt-badge-solid"
                            : "rt-badge-outline"
                        }
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">{formatDisplayDate(order.createdAt, dateMode)}</td>
                    <td className="text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => router.push(`/dashboard/orders?view=detail&id=${order.id}`)}
                          className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                          title="View order details"
                          aria-label="View order details"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          disabled={!editable}
                          onClick={() => openEdit(order)}
                          className="rt-text-action cursor-pointer no-underline whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                          title={editable ? "Edit order (within 1 hour)" : "Edit disabled (1 hour window expired)"}
                          aria-label="Edit order"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={!editable}
                          onClick={() => setDeleteTarget(order)}
                          className="rt-text-action cursor-pointer no-underline whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                          title={editable ? "Delete order (within 1 hour)" : "Delete disabled (1 hour window expired)"}
                          aria-label="Delete order"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={13} className="py-10 text-center text-sm text-slate-400">
                  No orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editOrder && (
        <Modal title={`Edit Order ${editOrder.orderNumber}`} onClose={() => setEditOrder(null)}>
          <form onSubmit={handleSaveEdit} className="space-y-3 text-sm">
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Customer Name</span>
                <input required className="rt-input w-full" value={orderForm.customerName} onChange={(e) => setOrderForm((f) => ({ ...f, customerName: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Email</span>
                <input required type="email" className="rt-input w-full" value={orderForm.customerEmail} onChange={(e) => setOrderForm((f) => ({ ...f, customerEmail: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Phone</span>
                <input required className="rt-input w-full" value={orderForm.customerPhone} onChange={(e) => setOrderForm((f) => ({ ...f, customerPhone: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Payment Method</span>
                <select className="rt-input w-full" value={orderForm.paymentMethod} onChange={(e) => setOrderForm((f) => ({ ...f, paymentMethod: e.target.value as OrderRow["paymentMethod"] }))}>
                  <option value="ESEWA">eSewa</option>
                  <option value="KHALTI">Khalti</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="MOBILE_BANKING">Mobile Banking</option>
                  <option value="COD">Cash on Delivery</option>
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-semibold text-slate-600">Delivery Address</span>
                <input required className="rt-input w-full" value={orderForm.addressLine} onChange={(e) => setOrderForm((f) => ({ ...f, addressLine: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">City</span>
                <input className="rt-input w-full" value={orderForm.city} onChange={(e) => setOrderForm((f) => ({ ...f, city: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Delivery Notes</span>
                <input className="rt-input w-full" value={orderForm.deliveryNotes} onChange={(e) => setOrderForm((f) => ({ ...f, deliveryNotes: e.target.value }))} />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditOrder(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[100px] justify-center disabled:opacity-50">
                {busy ? <Spinner size="sm" /> : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          label={`Order ${deleteTarget.orderNumber}`}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

export default function CustomerOrdersPage() {
  return (
    <Suspense fallback={<CenteredSpinner className="py-16" />}>
      <OrdersContent />
    </Suspense>
  );
}
