"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, Package, Pencil, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { formatRs } from "@/lib/catalog-data";
import {
  formatDisplayDate,
  inferUnit,
  matchesDateFilter,
  type DateMode,
} from "@/lib/date-utils";
import { DateModeSelector } from "@/components/DateModeSelector";
import { WireframeImageGallery } from "@/components/WireframeImageGallery";
import { ConfirmDeleteModal, Modal } from "@/components/Modal";
import { CenteredSpinner, Spinner } from "@/components/Spinner";

interface CartMedia {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary?: boolean;
}

interface CartLine {
  id: string;
  productId: string;
  productName: string;
  productType?: string;
  categoryName: string;
  imageUrl?: string | null;
  media?: CartMedia[];
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  lineTotal: number;
  status?: string;
  createdAt?: string;
}

interface CartPayload {
  items: CartLine[];
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  vatAmount: number;
  grandTotal: number;
}

function CartsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const viewParam = searchParams.get("view");
  const idParam = searchParams.get("id");

  const [cart, setCart] = useState<CartPayload>({
    items: [],
    subtotal: 0,
    discountTotal: 0,
    deliveryCharge: 0,
    vatAmount: 0,
    grandTotal: 0,
  });
  const [loaded, setLoaded] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [dateMode, setDateMode] = useState<DateMode>("NP");

  const [editItem, setEditItem] = useState<CartLine | null>(null);
  const [editQty, setEditQty] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<CartLine | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const loadCart = () => {
    apiFetch<CartPayload>("/cart")
      .then((data) => setCart(data))
      .catch((err: Error) => {
        showToast({ type: "error", title: "Could Not Load Cart", message: err.message });
      })
      .finally(() => setLoaded(true));
  };

  useEffect(() => {
    loadCart();
  }, []);

  const filteredItems = useMemo(() => {
    return cart.items.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        item.productName.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q);
      const itemStatus = item.status || "IN_CART";
      const matchStatus = statusFilter === "all" || itemStatus === statusFilter;
      const matchDate = matchesDateFilter(item.createdAt, dateFilter);
      return matchSearch && matchStatus && matchDate;
    });
  }, [cart.items, search, statusFilter, dateFilter]);

  const allSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedIds.includes(i.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((i) => i.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const handleOrderSelected = () => {
    const itemsToOrder =
      selectedIds.length > 0
        ? cart.items.filter((i) => selectedIds.includes(i.id))
        : filteredItems;
    if (itemsToOrder.length === 0) return;
    const query = itemsToOrder.map((i) => `${i.productId}:${i.quantity}`).join(",");
    router.push(`/dashboard/products?step=shipping&items=${encodeURIComponent(query)}`);
  };

  const handleUpdateQty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setBusy(true);
    try {
      const updated = await apiFetch<CartPayload>(`/cart/items/${editItem.productId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: Math.max(1, Math.min(999, Number(editQty) || 1)) }),
      });
      setCart(updated);
      setEditItem(null);
      showToast({ type: "success", title: "Updated", message: "Cart item quantity updated." });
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
      const updated = await apiFetch<CartPayload>(`/cart/items/${deleteTarget.productId}`, {
        method: "DELETE",
      });
      setCart(updated);
      setDeleteTarget(null);
      showToast({ type: "success", title: "Removed", message: "Removed item from your cart." });
    } catch (err) {
      showToast({ type: "error", title: "Remove Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  if (viewParam === "detail") {
    const detailItem = cart.items.find((i) => i.id === idParam || i.productId === idParam) || cart.items[0] || null;
    if (!loaded) {
      return <CenteredSpinner className="py-16" />;
    }
    if (!detailItem) {
      return (
        <div className="space-y-4">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">Cart details</h1>
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            No cart items found.
          </div>
        </div>
      );
    }

    const gallery = detailItem.media?.length
      ? detailItem.media.map((m) => m.url)
      : detailItem.imageUrl
        ? [detailItem.imageUrl]
        : [];
    const itemTotal = detailItem.unitPrice * detailItem.quantity;
    const discount = Math.max(0, itemTotal - detailItem.lineTotal);
    const delivery = 0;
    const subAmount = Math.max(0, itemTotal + delivery - discount);
    const vat = 0;
    const tax = 0;

    return (
      <div className="space-y-6 w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">Cart details</h1>
          <div className="flex items-center gap-2">
            <DateModeSelector value={dateMode} onChange={setDateMode} />
            <button
              type="button"
              onClick={() =>
                router.push(`/dashboard/products?step=shipping&productId=${detailItem.productId}&qty=${detailItem.quantity}`)
              }
              className="px-5 py-2 rounded-lg bg-brand-amber text-brand-navy text-sm font-bold hover:opacity-90"
            >
              Order
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <WireframeImageGallery images={gallery} alt={detailItem.productName} />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-lg font-bold text-brand-navy border-b border-slate-100 pb-2">
                Summary
              </h2>
              <div className="grid grid-cols-2 gap-y-2.5 text-sm">
                <span className="text-slate-500">Product name</span>
                <span className="font-semibold text-brand-navy text-right">{detailItem.productName}</span>
                <span className="text-slate-500">Category</span>
                <span className="font-medium text-right">{detailItem.categoryName}</span>
                <span className="text-slate-500">Qty</span>
                <span className="font-medium text-right">{detailItem.quantity}</span>
                <span className="text-slate-500">Unit</span>
                <span className="font-medium text-right">{inferUnit(detailItem.productType)}</span>
                <span className="text-slate-500">Unit price</span>
                <span className="font-medium text-right">{formatRs(detailItem.unitPrice)}</span>
                <span className="text-slate-500">Grand amount</span>
                <span className="font-bold text-brand-navy text-right">{formatRs(detailItem.lineTotal)}</span>
                <span className="text-slate-500">Cart Date</span>
                <span className="font-medium text-right">{formatDisplayDate(detailItem.createdAt, dateMode)}</span>
                <span className="text-slate-500">Courier</span>
                <span className="font-medium text-right">Robotech-Store</span>
                <span className="text-slate-500">Status</span>
                <span className="text-right">
                  <span className="rt-badge-outline">{detailItem.status || "IN_CART"}</span>
                </span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2.5 text-sm">
              <h2 className="text-lg font-bold text-brand-navy border-b border-slate-100 pb-2">
                Calculations
              </h2>
              <div className="flex justify-between">
                <span className="text-slate-600">Item total</span>
                <span>{formatRs(itemTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Delivery charges</span>
                <span>{formatRs(delivery)}</span>
              </div>
              <div className="flex justify-between text-amber-700">
                <span>Discount</span>
                <span>-{formatRs(discount)}</span>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between font-semibold">
                <span>Sub amount</span>
                <span>{formatRs(subAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">VAT</span>
                <span>{formatRs(vat)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Tax</span>
                <span>{formatRs(tax)}</span>
              </div>
              <div className="border-t border-slate-900 pt-2 flex justify-between text-base font-bold text-brand-navy">
                <span>Grand amount</span>
                <span>{formatRs(detailItem.lineTotal)}</span>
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
        <h1 className="font-heading text-3xl font-bold text-brand-navy">All carts</h1>
        <DateModeSelector value={dateMode} onChange={setDateMode} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2">
          <Search className="h-4 w-4 text-slate-400 mr-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search carts"
            className="text-sm outline-none bg-transparent w-48"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rt-input"
        >
          <option value="all">All Status</option>
          <option value="IN_CART">IN_CART</option>
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rt-input"
        />
        {filteredItems.length > 0 && (
          <button
            type="button"
            onClick={handleOrderSelected}
            className="ml-auto px-5 py-2 rounded-lg bg-brand-amber text-brand-navy text-sm font-bold hover:opacity-90 whitespace-nowrap"
          >
            {selectedIds.length > 0
              ? `Order Selected (${selectedIds.length})`
              : "Order All"}
          </button>
        )}
      </div>

      <div className="rt-table-wrap">
        <table className="rt-table min-w-[1050px]">
          <thead>
            <tr>
              <th className="w-10 text-center">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 accent-brand-primary cursor-pointer"
                  aria-label="Select all cart items"
                />
              </th>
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
            {!loaded ? (
              <tr>
                <td colSpan={11} className="py-12 text-center">
                  <Spinner size="lg" />
                </td>
              </tr>
            ) : filteredItems.length > 0 ? (
              filteredItems.map((item, idx) => (
                <tr key={item.id}>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      className="h-4 w-4 accent-brand-primary cursor-pointer"
                      aria-label={`Select ${item.productName}`}
                    />
                  </td>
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
                      <span className="h-10 w-10 rounded-md bg-slate-100 border border-slate-200 inline-flex items-center justify-center">
                        <Package className="h-4 w-4 text-slate-400" />
                      </span>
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
                  <td className="whitespace-nowrap">{formatDisplayDate(item.createdAt, dateMode)}</td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => router.push(`/dashboard/carts?view=detail&id=${item.id}`)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="View cart details"
                        aria-label="View cart details"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditItem(item);
                          setEditQty(item.quantity);
                        }}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="Edit quantity"
                        aria-label="Edit quantity"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rt-text-action cursor-pointer no-underline whitespace-nowrap"
                        title="Delete cart item"
                        aria-label="Delete cart item"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={11} className="py-10 text-center text-sm text-slate-400">
                  No cart items found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editItem && (
        <Modal title={`Edit Quantity: ${editItem.productName}`} onClose={() => setEditItem(null)}>
          <form onSubmit={handleUpdateQty} className="space-y-4 text-sm">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600">Quantity</span>
              <input
                type="number"
                min={1}
                max={999}
                required
                value={editQty}
                onChange={(e) => setEditQty(Number(e.target.value))}
                className="rt-input w-full"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditItem(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="rt-btn-primary text-xs py-2 min-w-[72px] justify-center disabled:opacity-50">
                {busy ? <Spinner size="sm" /> : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          label={deleteTarget.productName}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

export default function CartsPage() {
  return (
    <Suspense fallback={<CenteredSpinner className="py-16" />}>
      <CartsContent />
    </Suspense>
  );
}
