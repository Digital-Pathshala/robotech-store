"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageSquare, ShoppingBag, ShoppingCart, Wallet } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatRs } from "@/lib/catalog-data";

interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  addressLine?: string;
  grandTotal: string | number;
  createdAt: string;
  items: { productName: string; quantity: number }[];
}

interface CustomerInquiry {
  id: string;
  serviceName: string;
  message: string;
  status: string;
  createdAt: string;
}

interface CartSummary {
  items: { id: string; productName: string; quantity: number; unitPrice: number; lineTotal: number }[];
  grandTotal: number;
}

export default function CustomerOverviewPage() {
  const [fullName, setFullName] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [cart, setCart] = useState<CartSummary>({ items: [], grandTotal: 0 });
  const [inquiries, setInquiries] = useState<CustomerInquiry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<{ user: { fullName: string } }>("/auth/me"),
      apiFetch<{ orders: CustomerOrder[] }>("/commerce/orders"),
      apiFetch<CartSummary>("/cart"),
      apiFetch<{ inquiries: CustomerInquiry[] }>("/inquiries/mine"),
    ])
      .then(([meRes, ordersRes, cartRes, inqRes]) => {
        setFullName(meRes.user.fullName);
        setOrders(ordersRes.orders);
        setCart(cartRes);
        setInquiries(inqRes.inquiries);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const totalPayments = orders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + Number(o.grandTotal), 0);

  const stats = [
    { label: "Total Orders", value: orders.length, icon: ShoppingBag, tone: "text-brand-primary bg-blue-50", href: "/dashboard/orders" },
    { label: "Total Payments", value: formatRs(totalPayments), icon: Wallet, tone: "text-amber-700 bg-amber-50", href: "/dashboard/orders" },
    { label: "Items in Cart", value: cart.items.reduce((s, i) => s + i.quantity, 0), icon: ShoppingCart, tone: "text-brand-navy bg-slate-100", href: "/dashboard/carts" },
    { label: "Total Inquiries", value: inquiries.length, icon: MessageSquare, tone: "text-brand-primary bg-blue-50", href: "/dashboard/inquiries" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-navy">
            {fullName ? `Welcome, ${fullName}` : "Customer Dashboard"}
          </h1>
          <p className="text-sm text-slate-500">
            Your live orders, saved cart items, payments, and service inquiries.
          </p>
        </div>
        <Link
          href="/dashboard/products"
          className="px-4 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
        >
          Browse Products
        </Link>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
          {error}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm hover:border-brand-primary transition-colors flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
              <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${s.tone}`}>
                <s.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="font-heading text-2xl font-bold text-brand-navy">
              {loading ? "—" : s.value}
            </p>
          </Link>
        ))}
      </div>

      {/* Live Orders Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-navy">My Recent Orders</h2>
          <Link href="/dashboard/orders" className="text-xs font-semibold text-brand-primary hover:underline">
            View all
          </Link>
        </div>
        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th>Order No</th>
                <th>Items</th>
                <th>Delivery Address</th>
                <th>Qty</th>
                <th>Amount</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-400">Loading orders...</td></tr>
              ) : orders.length > 0 ? (
                orders.slice(0, 5).map((order, idx) => (
                  <tr key={order.id}>
                    <td className="font-medium text-slate-700">{idx + 1}</td>
                    <td className="font-semibold text-brand-navy whitespace-nowrap">{order.orderNumber}</td>
                    <td className="text-slate-700">{order.items.map((i) => i.productName).join(", ")}</td>
                    <td className="max-w-[180px] truncate" title={order.addressLine}>
                      {order.addressLine || "-"}
                    </td>
                    <td>{order.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td className="font-semibold text-brand-navy whitespace-nowrap">{formatRs(Number(order.grandTotal))}</td>
                    <td>{order.paymentMethod}</td>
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
                  </tr>
                ))
              ) : (
                <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-400">No orders placed yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Live Cart Preview */}
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-lg font-semibold text-brand-navy">Cart Items</h2>
            <Link href="/dashboard/carts" className="text-xs font-semibold text-brand-primary hover:underline">
              Open Cart
            </Link>
          </div>
          {loading ? (
            <p className="text-xs text-slate-400 py-4 text-center">Loading cart...</p>
          ) : cart.items.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {cart.items.slice(0, 5).map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-brand-navy">{item.productName} × {item.quantity}</span>
                  <span className="text-slate-600">{formatRs(item.lineTotal)}</span>
                </div>
              ))}
              <div className="pt-3 flex items-center justify-between font-heading font-bold text-brand-navy">
                <span>Total</span>
                <span>{formatRs(cart.grandTotal)}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-4 text-center">Your cart is empty.</p>
          )}
        </div>

        {/* Live Inquiries Preview */}
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-lg font-semibold text-brand-navy">My Service Inquiries</h2>
            <Link href="/dashboard/inquiries" className="text-xs font-semibold text-brand-primary hover:underline">
              New Inquiry
            </Link>
          </div>
          {loading ? (
            <p className="text-xs text-slate-400 py-4 text-center">Loading inquiries...</p>
          ) : inquiries.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {inquiries.slice(0, 5).map((inq) => (
                <div key={inq.id} className="py-2.5 flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-brand-navy truncate">{inq.serviceName}</p>
                    <p className="text-xs text-slate-500 truncate">{inq.message}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-brand-primary shrink-0">
                    {inq.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-4 text-center">No service inquiries submitted yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
