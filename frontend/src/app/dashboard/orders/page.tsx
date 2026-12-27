"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { formatRs } from "@/lib/catalog-data";
import { downloadOrderCsv, openPrintablePdfInvoice } from "@/lib/invoice-export";

interface OrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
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
  invoice?: { invoiceNumber: string } | null;
  items: {
    productName: string;
    quantity: number;
    unitPrice: string | number;
    discountPercent: string | number;
    lineTotal: string | number;
  }[];
}

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    apiFetch<{ orders: OrderRow[] }>("/commerce/orders")
      .then((res) => {
        setOrders(res.orders);
      })
      .catch((err: Error) => {
        setError(err.message);
      })
      .finally(() => setLoaded(true));
  }, []);

  const toPrintable = (order: OrderRow) => ({
    orderNumber: order.orderNumber,
    invoiceNumber: order.invoice?.invoiceNumber,
    createdAt: order.createdAt,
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
    grandTotal: Number(order.grandTotal),
    items: order.items.map((i) => ({
      productName: i.productName,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      discountPercent: Number(i.discountPercent),
      lineTotal: Number(i.lineTotal),
    })),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-bold text-brand-navy">My Orders</h1>
        <span className="text-xs font-medium text-slate-500">Invoice export: PDF / Excel (CSV)</span>
      </div>

      {error && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
          {error} (Sign in as a customer to load your live orders.)
        </p>
      )}

      <div className="rt-table-wrap">
        <table className="rt-table">
          <thead>
            <tr>
              <th className="w-16">S.N</th>
              <th>Order No</th>
              <th>Items</th>
              <th>Delivery Address</th>
              <th>Qty</th>
              <th>Grand Amount</th>
              <th>Payment</th>
              <th>Status</th>
              <th className="w-36 text-center">Invoice</th>
            </tr>
          </thead>
          <tbody>
            {orders.length > 0 ? (
              orders.map((order, idx) => (
                <tr key={order.id}>
                  <td className="font-medium text-slate-700">{idx + 1}</td>
                  <td className="font-semibold text-brand-navy whitespace-nowrap">{order.orderNumber}</td>
                  <td>{order.items.map((i) => i.productName).join(", ")}</td>
                  <td className="max-w-[200px] truncate" title={order.addressLine}>
                    {order.addressLine || "-"}
                  </td>
                  <td>{order.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td className="font-semibold text-brand-navy whitespace-nowrap">
                    {formatRs(Number(order.grandTotal))}
                  </td>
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
                  <td className="text-center space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openPrintablePdfInvoice(toPrintable(order))}
                      className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadOrderCsv(toPrintable(order))}
                      className="px-2.5 py-1 rounded-md border border-brand-primary bg-blue-50 text-brand-primary text-xs font-semibold hover:bg-blue-100"
                    >
                      Excel
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                  {loaded ? "No orders placed yet." : "Loading orders..."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
