"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  MessageSquare,
  Pencil,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatRs } from "@/lib/catalog-data";
import { useToast } from "@/components/Toast";
import { Spinner } from "@/components/Spinner";

const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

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
    category?: { name: string } | null;
  } | null;
}

interface CustomerOrder {
  id: string;
  orderNumber: string;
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
  createdAt: string;
  items: OrderItemRow[];
}

interface CartRow {
  id: string;
  productId: string;
  orderNumber?: string | null;
  productName: string;
  productType?: string;
  categoryName: string;
  imageUrl?: string | null;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
  status?: string;
  createdAt?: string;
}

interface CustomerInquiry {
  id: string;
  contactName: string;
  email: string;
  phone: string;
  serviceName: string;
  message: string;
  adminRemarks?: string | null;
  status: string;
  createdAt: string;
}

type ConfirmDeleteState =
  | { type: "order"; id: string; label: string }
  | { type: "cart"; id: string; label: string }
  | { type: "inquiry"; id: string; label: string }
  | null;

function inferUnit(type?: string): string {
  if (type === "KIT") return "kit";
  if (type === "PROJECT") return "project";
  return "pcs";
}

function isOrderEditable(createdAt: string, nowMs: number): boolean {
  return nowMs - new Date(createdAt).getTime() <= ONE_HOUR_MS;
}

function formatDate(value?: string): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString();
}

export default function CustomerOverviewPage() {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [cartItems, setCartItems] = useState<CartRow[]>([]);
  const [inquiries, setInquiries] = useState<CustomerInquiry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // View modals
  const [viewOrder, setViewOrder] = useState<CustomerOrder | null>(null);
  const [viewCart, setViewCart] = useState<CartRow | null>(null);
  const [viewInquiry, setViewInquiry] = useState<CustomerInquiry | null>(null);

  // Edit modals
  const [editOrder, setEditOrder] = useState<CustomerOrder | null>(null);
  const [orderForm, setOrderForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    addressLine: "",
    city: "",
    deliveryNotes: "",
    paymentMethod: "COD" as CustomerOrder["paymentMethod"],
  });

  const [editCart, setEditCart] = useState<CartRow | null>(null);
  const [cartQty, setCartQty] = useState(1);

  const [editInquiry, setEditInquiry] = useState<CustomerInquiry | null>(null);
  const [inquiryForm, setInquiryForm] = useState({
    contactName: "",
    phone: "",
    serviceName: "",
    message: "",
  });

  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState>(null);
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [meRes, ordersRes, cartRes, inqRes] = await Promise.all([
        apiFetch<{ user: { fullName: string } }>("/auth/me"),
        apiFetch<{ orders: CustomerOrder[] }>("/commerce/orders"),
        apiFetch<{ items: CartRow[] }>("/cart"),
        apiFetch<{ inquiries: CustomerInquiry[] }>("/inquiries/mine"),
      ]);
      setFullName(meRes.user.fullName);
      setOrders(ordersRes.orders);
      setCartItems(cartRes.items);
      setInquiries(inqRes.inquiries);
      setNowMs(Date.now());
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const stats = useMemo(() => {
    const weekAgo = nowMs - ONE_WEEK_MS;
    const isThisWeek = (iso?: string) => (iso ? new Date(iso).getTime() >= weekAgo : false);

    const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
    const ordersThisWeek = orders.filter((o) => isThisWeek(o.createdAt)).length;

    const totalPayments = activeOrders.reduce((sum, o) => sum + Number(o.grandTotal), 0);
    const paymentsThisWeek = activeOrders
      .filter((o) => isThisWeek(o.createdAt))
      .reduce((sum, o) => sum + Number(o.grandTotal), 0);

    const cartsThisWeek = cartItems.filter((c) => isThisWeek(c.createdAt)).length;
    const inquiriesThisWeek = inquiries.filter((i) => isThisWeek(i.createdAt)).length;

    return [
      {
        label: "Total Orders",
        value: loading ? <Spinner size="sm" /> : orders.length,
        sub: loading ? "" : `+${ordersThisWeek} this week`,
        icon: ShoppingBag,
        tone: "text-brand-primary bg-blue-50",
      },
      {
        label: "Total Payments",
        value: loading ? <Spinner size="sm" /> : formatRs(totalPayments),
        sub: loading ? "" : `${formatRs(paymentsThisWeek)} spent this week`,
        icon: Wallet,
        tone: "text-amber-700 bg-amber-50",
      },
      {
        label: "Total Carts",
        value: loading ? <Spinner size="sm" /> : cartItems.length,
        sub: loading ? "" : `+${cartsThisWeek} added this week`,
        icon: ShoppingCart,
        tone: "text-black bg-slate-100",
      },
      {
        label: "Total Inquiries",
        value: loading ? <Spinner size="sm" /> : inquiries.length,
        sub: loading ? "" : `+${inquiriesThisWeek} added this week`,
        icon: MessageSquare,
        tone: "text-brand-primary bg-blue-50",
      },
    ];
  }, [orders, cartItems, inquiries, loading, nowMs]);

  const openEditOrder = (order: CustomerOrder) => {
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

  const handleSaveOrder = async (e: React.FormEvent) => {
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
      showToast({ type: "success", title: "Order Updated", message: "Order details saved successfully." });
      setEditOrder(null);
      await loadAll();
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const openEditCart = (item: CartRow) => {
    setEditCart(item);
    setCartQty(item.quantity);
  };

  const handleSaveCart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCart) return;
    setBusy(true);
    try {
      await apiFetch(`/cart/items/${editCart.productId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: Math.max(1, Math.min(999, Number(cartQty) || 1)) }),
      });
      showToast({ type: "success", title: "Cart Updated", message: "Cart item quantity updated." });
      setEditCart(null);
      await loadAll();
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const openEditInquiry = (inq: CustomerInquiry) => {
    setEditInquiry(inq);
    setInquiryForm({
      contactName: inq.contactName,
      phone: inq.phone,
      serviceName: inq.serviceName,
      message: inq.message,
    });
  };

  const handleSaveInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editInquiry) return;
    setBusy(true);
    try {
      await apiFetch(`/inquiries/mine/${editInquiry.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          contactName: inquiryForm.contactName.trim(),
          phone: inquiryForm.phone.trim(),
          serviceName: inquiryForm.serviceName.trim(),
          message: inquiryForm.message.trim(),
        }),
      });
      showToast({ type: "success", title: "Inquiry Updated", message: "Your inquiry was updated." });
      setEditInquiry(null);
      await loadAll();
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      if (confirmDelete.type === "order") {
        await apiFetch(`/commerce/orders/${confirmDelete.id}`, { method: "DELETE" });
      } else if (confirmDelete.type === "cart") {
        await apiFetch(`/cart/items/${confirmDelete.id}`, { method: "DELETE" });
      } else {
        await apiFetch(`/inquiries/mine/${confirmDelete.id}`, { method: "DELETE" });
      }
      showToast({ type: "success", title: "Deleted", message: `${confirmDelete.label} deleted successfully.` });
      setConfirmDelete(null);
      await loadAll();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 w-full">
      <h1 className="font-heading text-3xl font-bold text-brand-navy">
        Hello {fullName || "Customer"}, Welcome to Customer dashboard
      </h1>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
          {error}
        </div>
      )}

      {/* 4 Stat Cards in one row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-brand-surface rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-black">{s.label}</p>
              <span className={`h-10 w-10 rounded-xl flex items-center justify-center ${s.tone}`}>
                <s.icon className="h-5 w-5" />
              </span>
            </div>
            <p className="font-heading text-3xl font-bold text-black">{s.value}</p>
          </div>
        ))}
      </div>

      {/* 1. Orders Table */}
      <section className="space-y-2">
        <h2 className="text-xl font-bold text-brand-navy">Orders</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[1150px]">
            <thead>
              <tr>
                <th className="w-14">S.N</th>
                <th>Order No</th>
                <th>Items</th>
                <th>Category</th>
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
                <tr>
                  <td colSpan={12} className="py-10 text-center">
                    <Spinner size="lg" />
                  </td>
                </tr>
              ) : orders.length > 0 ? (
                orders.map((order, idx) => {
                  const firstItem = order.items[0];
                  const editable = isOrderEditable(order.createdAt, nowMs);
                  const categories = Array.from(
                    new Set(
                      order.items
                        .map((i) => i.product?.category?.name)
                        .filter((v): v is string => Boolean(v))
                    )
                  );
                  const units = Array.from(
                    new Set(order.items.map((i) => inferUnit(i.product?.type)))
                  );
                  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0);

                  return (
                    <tr key={order.id}>
                      <td className="font-medium text-slate-700">{idx + 1}</td>
                      <td className="font-semibold text-brand-navy whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="max-w-[220px] truncate" title={order.items.map((i) => i.productName).join(", ")}>
                        {order.items.map((i) => i.productName).join(", ") || "-"}
                      </td>
                      <td>{categories.length ? categories.join(", ") : "-"}</td>
                      <td>{totalQty}</td>
                      <td>{units.length ? units.join(", ") : "pcs"}</td>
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
                      <td className="whitespace-nowrap">{formatDate(order.createdAt)}</td>
                      <td className="whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewOrder(order)}
                            className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                            title="View order"
                            aria-label="View order"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!editable}
                            onClick={() => openEditOrder(order)}
                            className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                            title={
                              editable
                                ? "Edit order (within 1 hour)"
                                : "Editing disabled (1 hour window expired)"
                            }
                            aria-label="Edit order"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: "order",
                                id: order.id,
                                label: `Order ${order.orderNumber}`,
                              })
                            }
                            className="p-1.5 rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                            title="Delete order"
                            aria-label="Delete order"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={12} className="py-8 text-center text-sm text-slate-400">
                    No orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Carts Table */}
      <section className="space-y-2">
        <h2 className="text-xl font-bold text-brand-navy">Carts</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[1050px]">
            <thead>
              <tr>
                <th className="w-14">S.N</th>
                <th>Items</th>
                <th>Image</th>
                <th>Qty</th>
                <th>Unit</th>
                <th>Unit Price</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Cart Created At</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center">
                    <Spinner size="lg" />
                  </td>
                </tr>
              ) : cartItems.length > 0 ? (
                cartItems.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="font-medium text-slate-700">{idx + 1}</td>
                    <td className="font-semibold text-brand-navy">{item.productName}</td>
                    <td>
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-10 w-10 rounded-md object-cover border border-slate-200"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td>{item.quantity}</td>
                    <td>{inferUnit(item.productType)}</td>
                    <td className="whitespace-nowrap">{formatRs(item.unitPrice)}</td>
                    <td className="font-semibold text-brand-navy whitespace-nowrap">
                      {formatRs(item.lineTotal)}
                    </td>
                    <td>
                      <span className="rt-badge-outline">{item.status || "IN_CART"}</span>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(item.createdAt)}</td>
                    <td className="whitespace-nowrap text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewCart(item)}
                          className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          title="View cart item"
                          aria-label="View cart item"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCart(item)}
                          className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          title="Edit quantity"
                          aria-label="Edit quantity"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              type: "cart",
                              id: item.productId,
                              label: item.productName,
                            })
                          }
                          className="p-1.5 rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                          title="Delete cart item"
                          aria-label="Delete cart item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-sm text-slate-400">
                    No cart items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Inquiries Table */}
      <section className="space-y-2">
        <h2 className="text-xl font-bold text-brand-navy">Inquiries</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[900px]">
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
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <Spinner size="lg" />
                  </td>
                </tr>
              ) : inquiries.length > 0 ? (
                inquiries.map((inq, idx) => (
                  <tr key={inq.id}>
                    <td className="font-medium text-slate-700">{idx + 1}</td>
                    <td className="font-semibold text-brand-navy">{inq.contactName}</td>
                    <td className="whitespace-nowrap">{inq.serviceName}</td>
                    <td className="max-w-[280px] truncate" title={inq.message}>
                      {inq.message}
                    </td>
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
                    <td className="whitespace-nowrap">{formatDate(inq.createdAt)}</td>
                    <td className="whitespace-nowrap text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewInquiry(inq)}
                          className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          title="View inquiry"
                          aria-label="View inquiry"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditInquiry(inq)}
                          className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          title="Edit inquiry"
                          aria-label="Edit inquiry"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              type: "inquiry",
                              id: inq.id,
                              label: `Inquiry "${inq.serviceName}"`,
                            })
                          }
                          className="p-1.5 rounded-md border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                          title="Delete inquiry"
                          aria-label="Delete inquiry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-slate-400">
                    No service inquiries found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* View Order Modal */}
      {viewOrder && (
        <Modal title={`Order ${viewOrder.orderNumber}`} onClose={() => setViewOrder(null)}>
          <div className="space-y-3 text-sm">
            <div className="grid sm:grid-cols-2 gap-2">
              <p><span className="font-semibold">Customer:</span> {viewOrder.customerName}</p>
              <p><span className="font-semibold">Email:</span> {viewOrder.customerEmail}</p>
              <p><span className="font-semibold">Phone:</span> {viewOrder.customerPhone}</p>
              <p><span className="font-semibold">Payment:</span> {viewOrder.paymentMethod}</p>
              <p className="sm:col-span-2"><span className="font-semibold">Address:</span> {viewOrder.addressLine}{viewOrder.city ? `, ${viewOrder.city}` : ""}</p>
              {viewOrder.deliveryNotes && (
                <p className="sm:col-span-2"><span className="font-semibold">Notes:</span> {viewOrder.deliveryNotes}</p>
              )}
              <p><span className="font-semibold">Status:</span> {viewOrder.status}</p>
              <p><span className="font-semibold">Order Date:</span> {formatDate(viewOrder.createdAt)}</p>
            </div>
            <div className="border-t border-slate-200 pt-2 space-y-1">
              {viewOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.productName} × {item.quantity}</span>
                  <span className="font-semibold">{formatRs(Number(item.lineTotal))}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold border-t border-slate-200 pt-2">
                <span>Grand Total</span>
                <span>{formatRs(Number(viewOrder.grandTotal))}</span>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Order Modal */}
      {editOrder && (
        <Modal title={`Edit Order ${editOrder.orderNumber}`} onClose={() => setEditOrder(null)}>
          <form onSubmit={handleSaveOrder} className="space-y-3 text-sm">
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
                <select className="rt-input w-full" value={orderForm.paymentMethod} onChange={(e) => setOrderForm((f) => ({ ...f, paymentMethod: e.target.value as CustomerOrder["paymentMethod"] }))}>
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

      {/* View Cart Modal */}
      {viewCart && (
        <Modal title={viewCart.productName} onClose={() => setViewCart(null)}>
          <div className="space-y-3 text-sm">
            {viewCart.imageUrl && (
              <img src={viewCart.imageUrl} alt={viewCart.productName} className="h-32 w-32 object-cover rounded-lg border border-slate-200" />
            )}
            <p><span className="font-semibold">Order No:</span> {viewCart.orderNumber || "-"}</p>
            <p><span className="font-semibold">Category:</span> {viewCart.categoryName}</p>
            <p><span className="font-semibold">Quantity:</span> {viewCart.quantity} {inferUnit(viewCart.productType)}</p>
            <p><span className="font-semibold">Unit Price:</span> {formatRs(viewCart.unitPrice)}</p>
            <p><span className="font-semibold">Amount:</span> {formatRs(viewCart.lineTotal)}</p>
            <p><span className="font-semibold">Created At:</span> {formatDate(viewCart.createdAt)}</p>
          </div>
        </Modal>
      )}

      {/* Edit Cart Modal */}
      {editCart && (
        <Modal title={`Edit Cart: ${editCart.productName}`} onClose={() => setEditCart(null)}>
          <form onSubmit={handleSaveCart} className="space-y-3 text-sm">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Quantity</span>
              <input
                type="number"
                min={1}
                max={999}
                required
                className="rt-input w-full"
                value={cartQty}
                onChange={(e) => setCartQty(Number(e.target.value))}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditCart(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[120px] justify-center disabled:opacity-50">
                {busy ? <Spinner size="sm" /> : "Update Quantity"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* View Inquiry Modal */}
      {viewInquiry && (
        <Modal title="Inquiry Details" onClose={() => setViewInquiry(null)}>
          <div className="space-y-2 text-sm">
            <p><span className="font-semibold">Inquiry Name:</span> {viewInquiry.contactName}</p>
            <p><span className="font-semibold">Phone:</span> {viewInquiry.phone}</p>
            <p><span className="font-semibold">Service Type:</span> {viewInquiry.serviceName}</p>
            <p><span className="font-semibold">Status:</span> {viewInquiry.status}</p>
            <p><span className="font-semibold">Message:</span> {viewInquiry.message}</p>
            {viewInquiry.adminRemarks && (
              <p><span className="font-semibold">Admin Remarks:</span> {viewInquiry.adminRemarks}</p>
            )}
            <p><span className="font-semibold">Created At:</span> {formatDate(viewInquiry.createdAt)}</p>
          </div>
        </Modal>
      )}

      {/* Edit Inquiry Modal */}
      {editInquiry && (
        <Modal title="Edit Service Inquiry" onClose={() => setEditInquiry(null)}>
          <form onSubmit={handleSaveInquiry} className="space-y-3 text-sm">
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Inquiry Name</span>
                <input required className="rt-input w-full" value={inquiryForm.contactName} onChange={(e) => setInquiryForm((f) => ({ ...f, contactName: e.target.value }))} />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-slate-600">Phone</span>
                <input required className="rt-input w-full" value={inquiryForm.phone} onChange={(e) => setInquiryForm((f) => ({ ...f, phone: e.target.value }))} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Service Type</span>
              <select className="rt-input w-full" value={inquiryForm.serviceName} onChange={(e) => setInquiryForm((f) => ({ ...f, serviceName: e.target.value }))}>
                <option>Teacher Training</option>
                <option>Exhibition Guidance</option>
                <option>Project Guidance</option>
                <option>Science Guidance</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Message</span>
              <textarea required rows={4} className="rt-input w-full" value={inquiryForm.message} onChange={(e) => setInquiryForm((f) => ({ ...f, message: e.target.value }))} />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditInquiry(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[100px] justify-center disabled:opacity-50">
                {busy ? <Spinner size="sm" /> : "Save Changes"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Dialog */}
      {confirmDelete && (
        <Modal title="Confirm Delete" onClose={() => setConfirmDelete(null)}>
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">
              Are you sure you want to delete <strong>{confirmDelete.label}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50 min-w-[76px] inline-flex items-center justify-center"
              >
                {busy ? <Spinner size="sm" /> : "Delete"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-heading text-base font-bold text-brand-navy">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-black"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
