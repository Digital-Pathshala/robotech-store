"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin, Minus, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { getSessionUser } from "@/lib/auth-client";
import { useToast } from "@/components/Toast";
import { formatRs } from "@/lib/catalog-data";

const PAYMENT_METHODS = [
  { label: "Mobile Banking", value: "MOBILE_BANKING" },
  { label: "eSewa", value: "ESEWA" },
  { label: "Khalti", value: "KHALTI" },
  { label: "Cash on Delivery", value: "COD" },
] as const;

interface CartLine {
  id: string;
  productId: string;
  productName: string;
  categoryName: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
}

interface CartPayload {
  items: CartLine[];
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  vatAmount: number;
  grandTotal: number;
}

export default function CartsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [cart, setCart] = useState<CartPayload>({
    items: [],
    subtotal: 0,
    discountTotal: 0,
    deliveryCharge: 0,
    vatAmount: 0,
    grandTotal: 0,
  });
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]["value"]>("ESEWA");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<{ label: string; address: string }[]>([]);
  const [selectedAddressMode, setSelectedAddressMode] = useState<string>("NEW");
  const [submitting, setSubmitting] = useState(false);

  const loadCart = () => {
    apiFetch<CartPayload>("/cart")
      .then((data) => setCart(data))
      .catch((err: Error) => {
        showToast({ type: "error", title: "Could Not Load Cart", message: err.message });
      });
  };

  useEffect(() => {
    const user = getSessionUser();
    if (user) {
      setCustomerName(user.fullName);
      setCustomerEmail(user.email);
    }
    loadCart();
    apiFetch<{ user: { phone?: string | null; savedAddresses?: { label: string; address: string }[] } }>("/auth/me")
      .then((res) => {
        if (res.user.phone) setCustomerPhone((prev) => prev || res.user.phone || "");
        const list = res.user.savedAddresses ?? [];
        setSavedAddresses(list);
        if (list.length > 0) {
          setSelectedAddressMode("0");
          setAddressLine(list[0].address);
        }
      })
      .catch(() => {});
  }, []);

  const updateQty = async (productId: string, nextQty: number) => {
    if (nextQty <= 0) {
      await removeItem(productId);
      return;
    }
    try {
      const updated = await apiFetch<CartPayload>(`/cart/items/${productId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: Math.min(999, nextQty) }),
      });
      setCart(updated);
    } catch (err) {
      showToast({ type: "error", title: "Update Failed", message: (err as Error).message });
    }
  };

  const removeItem = async (productId: string) => {
    try {
      const updated = await apiFetch<CartPayload>(`/cart/items/${productId}`, {
        method: "DELETE",
      });
      setCart(updated);
      showToast({ type: "success", title: "Item Removed", message: "Removed item from your cart." });
    } catch (err) {
      showToast({ type: "error", title: "Remove Failed", message: (err as Error).message });
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.items.length === 0) {
      showToast({ type: "error", title: "Empty Cart", message: "Your cart is empty." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: { orderNumber: string } }>("/commerce/orders", {
        method: "POST",
        body: JSON.stringify({
          items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          paymentMethod,
          customerName,
          customerEmail,
          customerPhone,
          addressLine,
        }),
      });
      const cleared = await apiFetch<CartPayload>("/cart", { method: "DELETE" });
      setCart(cleared);
      showToast({
        type: "success",
        title: "Order Placed",
        message: `Order ${res.order.orderNumber} placed via ${paymentMethod}.`,
      });
      router.push("/dashboard/orders");
    } catch (err) {
      showToast({ type: "error", title: "Order Failed", message: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold text-brand-navy">Carts & Place Order</h1>

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleCheckout} className="lg:col-span-2 bg-brand-surface rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="font-heading text-lg font-semibold">Cart Items ({cart.items.length})</h2>
            {cart.items.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Your cart is empty. Browse products to add items.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {cart.items.map((item) => (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-brand-navy truncate">{item.productName}</p>
                      <p className="text-xs text-slate-500">
                        {formatRs(item.unitPrice)} {item.discountPercent > 0 ? `(-${item.discountPercent}%)` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button type="button" onClick={() => updateQty(item.productId, item.quantity - 1)} className="h-7 w-7 rounded border border-slate-300 flex items-center justify-center">
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-semibold">{item.quantity}</span>
                      <button type="button" disabled={item.quantity >= 999} onClick={() => updateQty(item.productId, item.quantity + 1)} className="h-7 w-7 rounded border border-slate-300 flex items-center justify-center disabled:opacity-40">
                        <Plus className="h-3 w-3" />
                      </button>
                      <span className="w-20 text-right font-semibold">{formatRs(item.lineTotal)}</span>
                      <button type="button" onClick={() => removeItem(item.productId)} className="p-1 text-red-500 hover:bg-red-50 rounded" aria-label="Remove item">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <h2 className="font-heading text-lg font-semibold">Shipping Address &amp; Payment</h2>

          {savedAddresses.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                Choose a saved address or enter a new one
              </p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr, idx) => (
                  <button
                    key={`${addr.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedAddressMode(String(idx));
                      setAddressLine(addr.address);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      selectedAddressMode === String(idx)
                        ? "bg-brand-primary text-white border-brand-primary"
                        : "bg-brand-bg text-slate-700 border-slate-300 hover:border-brand-primary"
                    }`}
                  >
                    {addr.label}: {addr.address.length > 26 ? `${addr.address.slice(0, 26)}…` : addr.address}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAddressMode("NEW");
                    setAddressLine("");
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                    selectedAddressMode === "NEW"
                      ? "bg-brand-navy text-white border-brand-navy"
                      : "bg-white text-slate-700 border-slate-300 hover:border-brand-navy"
                  }`}
                >
                  + New Address
                </button>
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" placeholder="Full Name" />
            <input required type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" placeholder="Email" />
            <input required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" placeholder="Phone Number" />
            <input
              required
              value={addressLine}
              onChange={(e) => {
                setAddressLine(e.target.value);
                if (selectedAddressMode !== "NEW") {
                  const chosen = savedAddresses[Number(selectedAddressMode)];
                  if (!chosen || chosen.address !== e.target.value) {
                    setSelectedAddressMode("NEW");
                  }
                }
              }}
              className="px-3 py-2 rounded-xl border border-slate-300"
              placeholder="Delivery Address (used on invoice)"
            />
          </div>

          <div>
            <p className="text-sm font-medium mb-2">Select Payment Method</p>
            <div className="grid sm:grid-cols-4 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setPaymentMethod(m.value)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
                    paymentMethod === m.value
                      ? "bg-brand-primary text-white border-brand-primary"
                      : "bg-brand-bg text-slate-700 border-slate-300"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.items.length === 0}
            className="px-5 py-2.5 rounded-xl bg-brand-amber text-brand-navy font-semibold text-sm hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Placing order..." : "Confirm Payment & Place Order"}
          </button>
        </form>

        <div className="bg-brand-surface rounded-xl border border-slate-200 p-6 space-y-3 h-fit">
          <h2 className="font-heading text-lg font-semibold">Calculations</h2>
          <div className="text-sm space-y-2">
            <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>{formatRs(cart.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">Delivery charges</span><span>{formatRs(cart.deliveryCharge)}</span></div>
            <div className="flex justify-between text-brand-amber"><span>Discount</span><span>-{formatRs(cart.discountTotal)}</span></div>
            <div className="flex justify-between"><span className="text-slate-600">VAT</span><span>{formatRs(cart.vatAmount)}</span></div>
            <div className="border-t border-slate-200 pt-2 flex justify-between font-heading font-bold text-lg">
              <span>Grand amount</span>
              <span>{formatRs(cart.grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
