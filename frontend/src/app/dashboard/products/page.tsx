"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Maximize2,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  X,
  ZoomIn,
} from "lucide-react";
import { discountedPrice, formatRs } from "@/lib/catalog-data";
import { getSessionUser } from "@/lib/auth-client";
import { apiFetch, uploadWebpFile } from "@/lib/api-client";
import { useToast } from "@/components/Toast";
import { CenteredSpinner, Spinner } from "@/components/Spinner";

interface ApiMedia {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary: boolean;
}

interface ApiProduct {
  id: string;
  slug: string;
  sku?: string | null;
  name: string;
  type: "COMPONENT" | "KIT" | "PROJECT";
  price: string | number;
  discountPercent: string | number;
  stockQuantity: number;
  shortDescription?: string | null;
  description?: string | null;
  category: { name: string; slug: string };
  media?: ApiMedia[];
}

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
}

interface PaymentQrItem {
  id: string;
  method: string;
  qrImageUrl: string;
}

interface CheckoutItem {
  productId: string;
  name: string;
  category: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
}

interface CalcTotals {
  subtotal: number;
  discountTotal: number;
  deliveryCharge: number;
  vatAmount: number;
  grandTotal: number;
}

const PAYMENT_METHODS = [
  { label: "Mobile Banking", value: "MOBILE_BANKING" },
  { label: "eSewa", value: "ESEWA" },
  { label: "Khalti", value: "KHALTI" },
  { label: "Cash on delivery", value: "COD" },
] as const;

type Step = "list" | "detail" | "shipping" | "payment";

function ProductImage({
  url,
  alt,
  className = "h-full w-full object-contain",
}: {
  url?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <Package className="h-10 w-10 text-brand-primary/60" />;
  }
  return <img src={url} alt={alt} onError={() => setFailed(true)} className={className} />;
}

function BrowseProductsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [step, setStep] = useState<Step>("list");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(6);

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [paymentQrs, setPaymentQrs] = useState<PaymentQrItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedProduct, setSelectedProduct] = useState<ApiProduct | null>(null);
  const [activeImageUrl, setActiveImageUrl] = useState("");
  const [zoomedImage, setZoomedImage] = useState<{ url: string; alt: string } | null>(null);
  const [qty, setQty] = useState(1);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);

  const [checkoutItems, setCheckoutItems] = useState<CheckoutItem[]>([]);
  const [serverTotals, setServerTotals] = useState<CalcTotals | null>(null);
  const [shipping, setShipping] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    addressLine: "",
  });
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]["value"]>("ESEWA");
  const [paymentScreenshot, setPaymentScreenshot] = useState<string>("");
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const primaryUrl = (item: ApiProduct) =>
    item.media?.find((m) => m.isPrimary)?.url || item.media?.[0]?.url || "";

  useEffect(() => {
    const user = getSessionUser();
    if (user) {
      setShipping((prev) => ({
        ...prev,
        customerName: prev.customerName || user.fullName,
        customerEmail: prev.customerEmail || user.email,
      }));
      apiFetch<{ user: { phone?: string | null; address?: string | null } }>("/auth/me")
        .then((res) => {
          setShipping((prev) => ({
            ...prev,
            customerPhone: prev.customerPhone || res.user.phone || "",
            addressLine: prev.addressLine || (res.user.address?.startsWith("[") ? "" : res.user.address || ""),
          }));
        })
        .catch(() => {});
    }

    Promise.all([
      apiFetch<{ categories: ApiCategory[] }>("/catalog/categories"),
      apiFetch<{ products: ApiProduct[] }>("/catalog/products"),
      apiFetch<{ paymentQrs: PaymentQrItem[] }>("/cms/overview").catch(() => ({ paymentQrs: [] })),
    ])
      .then(([catRes, prodRes, cmsRes]) => {
        setCategories(catRes.categories);
        setProducts(prodRes.products);
        setPaymentQrs(cmsRes.paymentQrs ?? []);

        const stepParam = searchParams.get("step");
        const prodIdParam = searchParams.get("productId");
        const qtyParam = Math.max(1, Number(searchParams.get("qty")) || 1);
        const itemsParam = searchParams.get("items");

        if (stepParam === "shipping" && itemsParam) {
          const parsedItems: CheckoutItem[] = [];
          for (const pair of itemsParam.split(",")) {
            const [pid, rawQty] = pair.split(":");
            const matched = prodRes.products.find((p) => p.id === pid);
            if (!matched) continue;
            parsedItems.push({
              productId: matched.id,
              name: matched.name,
              category: matched.category.name,
              imageUrl: primaryUrl(matched),
              quantity: Math.max(1, Number(rawQty) || 1),
              unitPrice: Number(matched.price),
              discountPercent: Number(matched.discountPercent),
            });
          }
          if (parsedItems.length > 0) {
            setCheckoutItems(parsedItems);
            setStep("shipping");
          }
        } else if (stepParam === "shipping" && prodIdParam) {
          const matched = prodRes.products.find((p) => p.id === prodIdParam);
          if (matched) {
            setCheckoutItems([
              {
                productId: matched.id,
                name: matched.name,
                category: matched.category.name,
                imageUrl: primaryUrl(matched),
                quantity: qtyParam,
                unitPrice: Number(matched.price),
                discountPercent: Number(matched.discountPercent),
              },
            ]);
            setStep("shipping");
          }
        }
      })
      .catch((err: Error) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    if ((step !== "shipping" && step !== "payment") || checkoutItems.length === 0) return;
    apiFetch<CalcTotals>("/commerce/calculate", {
      method: "POST",
      body: JSON.stringify({
        items: checkoutItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        deliveryCharge: 0,
        vatPercent: 0,
      }),
    })
      .then((res) => setServerTotals(res))
      .catch(() => {});
  }, [step, checkoutItems]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
      const matchCat = category === "all" || p.category.slug === category;
      return matchSearch && matchCat;
    });
  }, [products, search, category]);

  const visibleProducts = filtered.slice(0, visibleCount);

  const openDetail = (product: ApiProduct) => {
    setSelectedProduct(product);
    setActiveImageUrl(primaryUrl(product));
    setQty(1);
    setStep("detail");
  };

  const handleAddToCart = async (product: ApiProduct, quantity: number) => {
    setAddingId(product.id);
    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId: product.id, quantity }),
      });
      setAddedId(product.id);
      setTimeout(() => setAddedId((c) => (c === product.id ? null : c)), 1500);
      showToast({
        type: "success",
        title: "Added to Cart",
        message: `Added ${quantity} × ${product.name} to your cart.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Could Not Add to Cart",
        message: (err as Error).message,
      });
    } finally {
      setAddingId(null);
    }
  };

  const startOrderFromProduct = (product: ApiProduct, quantity: number) => {
    setCheckoutItems([
      {
        productId: product.id,
        name: product.name,
        category: product.category.name,
        imageUrl: primaryUrl(product),
        quantity,
        unitPrice: Number(product.price),
        discountPercent: Number(product.discountPercent),
      },
    ]);
    setStep("shipping");
  };

  const handleConfirmPayment = async () => {
    if (checkoutItems.length === 0) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: { id: string; orderNumber: string } }>("/commerce/orders", {
        method: "POST",
        body: JSON.stringify({
          items: checkoutItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          paymentMethod,
          customerName: shipping.customerName.trim(),
          customerEmail: shipping.customerEmail.trim(),
          customerPhone: shipping.customerPhone.trim(),
          addressLine: shipping.addressLine.trim(),
          paymentScreenshotUrl:
            paymentScreenshot && !paymentScreenshot.startsWith("blob:")
              ? paymentScreenshot
              : undefined,
        }),
      });
      // Non-blocking cart cleanup so redirect happens immediately
      void Promise.all(
        checkoutItems.map((i) =>
          apiFetch(`/cart/items/${i.productId}`, { method: "DELETE" }).catch(() => null)
        )
      );
      showToast({
        type: "success",
        title: "Order Placed",
        message: `Order ${res.order.orderNumber} placed via ${paymentMethod}.`,
      });
      router.push(`/dashboard/orders?view=detail&id=${res.order.id}`);
    } catch (err) {
      setSubmitting(false);
      showToast({
        type: "error",
        title: "Order Failed",
        message: (err as Error).message,
      });
    }
  };

  const renderCalculations = () => {
    const itemTotal = serverTotals?.subtotal ?? 0;
    const delivery = serverTotals?.deliveryCharge ?? 0;
    const discount = serverTotals?.discountTotal ?? 0;
    const subAmount = Math.max(0, itemTotal + delivery - discount);
    const vat = serverTotals?.vatAmount ?? 0;
    const tax = 0;
    const grand = serverTotals?.grandTotal ?? 0;

    return (
      <div className="bg-slate-100 rounded-xl border border-slate-300 p-6 shadow-sm space-y-3.5 text-base h-fit">
        <h2 className="text-xl font-bold text-brand-navy border-b border-slate-100 pb-3">
          Calculations
        </h2>
        <div className="flex justify-between">
          <span className="text-slate-600">Item total</span>
          <span className="font-semibold">{formatRs(itemTotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Delivery charges</span>
          <span className="font-semibold">{formatRs(delivery)}</span>
        </div>
        <div className="flex justify-between text-amber-700 font-semibold">
          <span>Discount</span>
          <span>-{formatRs(discount)}</span>
        </div>
        <div className="border-t border-slate-200 pt-3 flex justify-between font-bold">
          <span>Sub amount</span>
          <span>{formatRs(subAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">VAT</span>
          <span className="font-semibold">{formatRs(vat)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Tax</span>
          <span className="font-semibold">{formatRs(tax)}</span>
        </div>
        <div className="border-t border-slate-900 pt-3 flex justify-between text-xl font-extrabold text-brand-navy">
          <span>Grand amount</span>
          <span>{formatRs(grand)}</span>
        </div>
      </div>
    );
  };

  if (step === "payment") {
    const isCod = paymentMethod === "COD";
    const matchedQr =
      paymentQrs.find((q) => q.method.toUpperCase() === paymentMethod.toUpperCase()) ||
      paymentQrs[0];
    const canConfirm = !submitting && (isCod || Boolean(paymentScreenshot));

    return (
      <div className="space-y-6 w-full">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">Select Payment Method</h1>
          <button
            type="button"
            onClick={() => setStep("shipping")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-5 shadow-sm">
            <div className="grid sm:grid-cols-2 gap-3">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setPaymentMethod(m.value)}
                  className={`px-4 py-3 rounded-xl border text-sm font-semibold text-left transition-colors ${
                    paymentMethod === m.value
                      ? "bg-brand-primary text-white border-brand-primary"
                      : "bg-brand-bg text-brand-navy border-slate-300 hover:border-brand-primary"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {!isCod && (
              <div className="space-y-4 pt-2 border-t border-slate-100">
                {/* QR Box */}
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-5">
                  {matchedQr?.qrImageUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedImage({
                          url: matchedQr.qrImageUrl,
                          alt: `${paymentMethod} QR Code`,
                        })
                      }
                      className="group relative cursor-zoom-in rounded-lg bg-white p-2 border border-slate-200"
                      aria-label={`Enlarge ${paymentMethod} QR Code`}
                    >
                      <img
                        src={matchedQr.qrImageUrl}
                        alt={`${paymentMethod} QR Code`}
                        className="max-h-72 max-w-[300px] w-auto h-auto object-contain rounded"
                      />
                      <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/0 group-hover:bg-black/25 transition-colors">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center justify-center h-12 w-12 rounded-xl bg-brand-navy/90 text-white shadow-lg">
                          <Maximize2 className="h-6 w-6" />
                        </span>
                      </span>
                    </button>
                  ) : (
                    <div className="h-56 w-56 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-500 text-center px-4">
                      QR code not uploaded yet in Admin Payment QR settings.
                    </div>
                  )}
                  <p className="mt-3 text-sm font-bold text-brand-navy">
                    Scan QR for payment
                  </p>
                </div>

                {/* Upload Payment Screenshot Box */}
                <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center space-y-3">
                  <p className="text-sm font-semibold text-brand-navy">
                    Upload Payment Screenshot
                  </p>

                  {paymentScreenshot ? (
                    <div className="space-y-3">
                      <img
                        src={paymentScreenshot}
                        alt="Payment Screenshot Preview"
                        className="mx-auto max-h-48 rounded-lg border border-slate-200 object-contain bg-white p-1"
                      />
                      <div className="flex items-center justify-center gap-3">
                        <a
                          href={paymentScreenshot}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-brand-navy hover:bg-slate-50"
                        >
                          View
                        </a>
                        <label className="cursor-pointer px-4 py-1.5 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700">
                          Re-upload
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setPaymentScreenshot(URL.createObjectURL(file));
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label className="inline-flex cursor-pointer flex-col items-center gap-2 px-6 py-4 rounded-xl bg-white border border-slate-300 hover:border-brand-primary transition-colors">
                      <span className="text-xs font-semibold text-brand-primary">
                        Click to upload screenshot
                      </span>
                      <span className="text-[11px] text-slate-500">
                        PNG, JPG, WebP supported
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const previewUrl = URL.createObjectURL(file);
                          setPaymentScreenshot(previewUrl);
                          setUploadingScreenshot(true);
                          try {
                            const uploaded = await uploadWebpFile(file, "paymentScreenshots");
                            setPaymentScreenshot(uploaded.publicUrl);
                            showToast({
                              type: "success",
                              title: "Screenshot Uploaded",
                              message: "Payment screenshot uploaded successfully.",
                            });
                          } catch (err) {
                            setPaymentScreenshot("");
                            showToast({
                              type: "error",
                              title: "Upload Failed",
                              message: (err as Error).message,
                            });
                          } finally {
                            setUploadingScreenshot(false);
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={!canConfirm || uploadingScreenshot}
                onClick={() => void handleConfirmPayment()}
                className="px-6 py-2.5 rounded-xl bg-brand-amber text-brand-navy font-bold text-sm hover:opacity-90 disabled:opacity-50 min-w-[148px] inline-flex items-center justify-center"
              >
                {submitting ? (
                  <Spinner size="sm" />
                ) : uploadingScreenshot ? (
                  "Uploading screenshot..."
                ) : (
                  "Confirm payment"
                )}
              </button>
              <button
                type="button"
                onClick={() => setStep("list")}
                className="px-6 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2 text-sm">
              <h2 className="text-lg font-bold text-brand-navy border-b border-slate-100 pb-2">
                Order Summary
              </h2>
              {checkoutItems.map((i) => (
                <div key={i.productId} className="flex justify-between">
                  <span>{i.name} × {i.quantity}</span>
                  <span className="font-semibold">
                    {formatRs(discountedPrice(i.unitPrice, i.discountPercent) * i.quantity)}
                  </span>
                </div>
              ))}
              <div className="border-t border-slate-900 pt-2 flex justify-between font-bold text-base text-brand-navy">
                <span>Grand amount</span>
                <span>{formatRs(serverTotals?.grandTotal ?? 0)}</span>
              </div>
            </div>
          </div>
        </div>

        {submitting && (
          <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl px-8 py-6 shadow-2xl flex flex-col items-center gap-3">
              <Spinner size="lg" />
              <p className="text-base font-bold text-brand-navy">Placing your order...</p>
            </div>
          </div>
        )}

        {zoomedImage && (
          <div
            className="fixed inset-0 !mt-0 z-[9999] bg-black/75 flex items-center justify-center p-4"
            onClick={() => setZoomedImage(null)}
          >
            <div
              className="relative bg-white rounded-2xl p-4 max-w-2xl w-full max-h-[90vh] flex flex-col items-center justify-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                className="absolute top-3 right-3 h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 text-brand-navy flex items-center justify-center"
                aria-label="Close zoomed image"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={zoomedImage.url}
                alt={zoomedImage.alt}
                className="max-h-[80vh] w-auto max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (step === "shipping") {
    return (
      <div className="space-y-6 w-full">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">Shipping Address</h1>
          <button
            type="button"
            onClick={() => setStep(selectedProduct ? "detail" : "list")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setStep("payment");
          }}
          className="grid lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-slate-100 rounded-xl border border-slate-300 p-7 shadow-sm space-y-5">
              <div className="grid sm:grid-cols-2 gap-5 text-base">
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-800">Name</span>
                  <input
                    required
                    value={shipping.customerName}
                    onChange={(e) => setShipping((s) => ({ ...s, customerName: e.target.value }))}
                    className="rt-input w-full text-base py-3 px-4"
                    placeholder="Full Name"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-800">Phone</span>
                  <input
                    required
                    value={shipping.customerPhone}
                    onChange={(e) => setShipping((s) => ({ ...s, customerPhone: e.target.value }))}
                    className="rt-input w-full text-base py-3 px-4"
                    placeholder="Phone Number"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-800">Email</span>
                  <input
                    required
                    type="email"
                    value={shipping.customerEmail}
                    onChange={(e) => setShipping((s) => ({ ...s, customerEmail: e.target.value }))}
                    className="rt-input w-full text-base py-3 px-4"
                    placeholder="Email"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-sm font-bold text-slate-800">Delivery address</span>
                  <input
                    required
                    value={shipping.addressLine}
                    onChange={(e) => setShipping((s) => ({ ...s, addressLine: e.target.value }))}
                    className="rt-input w-full text-base py-3 px-4"
                    placeholder="Delivery Address"
                  />
                </label>
              </div>
            </div>

            <div className="bg-slate-100 rounded-xl border border-slate-300 p-6 shadow-sm space-y-4">
              <h2 className="text-xl font-bold text-brand-navy">Product Details</h2>
              {checkoutItems.map((item) => (
                <div key={item.productId} className="flex items-center justify-between gap-4 text-base border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="h-20 w-20 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                      <ProductImage url={item.imageUrl} alt={item.name} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-base text-brand-navy truncate">{item.name}</p>
                      <p className="text-sm text-slate-600 mt-0.5">
                        {item.category} · Qty: {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="text-lg font-extrabold text-brand-navy whitespace-nowrap">
                    {formatRs(discountedPrice(item.unitPrice, item.discountPercent) * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="px-8 py-3.5 rounded-xl bg-brand-primary text-white text-base font-bold hover:bg-blue-700"
              >
                Proceed to order
              </button>
              <button
                type="button"
                onClick={() => {
                  setCheckoutItems([]);
                  setSelectedProduct(null);
                  setStep("list");
                }}
                className="px-8 py-3.5 rounded-xl border border-slate-300 bg-white text-black text-base font-bold hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">{renderCalculations()}</div>
        </form>
      </div>
    );
  }

  if (step === "detail" && selectedProduct) {
    const media = selectedProduct.media ?? [];
    const displayImg = activeImageUrl || primaryUrl(selectedProduct);
    const price = Number(selectedProduct.price);
    const discount = Number(selectedProduct.discountPercent);
    const related = products.filter((p) => p.id !== selectedProduct.id).slice(0, 4);
    const activeQr = paymentQrs[0]?.qrImageUrl;

    return (
      <div className="space-y-8 w-full">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-3xl font-bold text-brand-navy">{selectedProduct.name}</h1>
          <button
            type="button"
            onClick={() => setStep("list")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Vertical thumbnails + main image */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 flex gap-3 shadow-sm">
            <div className="flex flex-col gap-2 w-16 shrink-0">
              {(media.length ? media : [{ id: "empty", url: "", isPrimary: true }]).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => m.url && setActiveImageUrl(m.url)}
                  className={`h-16 w-16 rounded-lg border-2 overflow-hidden bg-slate-50 flex items-center justify-center ${
                    displayImg === m.url ? "border-brand-primary" : "border-slate-200"
                  }`}
                >
                  <ProductImage url={m.url} alt={selectedProduct.name} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => displayImg && setZoomedImage({ url: displayImg, alt: selectedProduct.name })}
              className="group relative flex-1 aspect-square rounded-xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden cursor-zoom-in"
              aria-label={`Zoom ${selectedProduct.name}`}
            >
              <ProductImage
                url={displayImg}
                alt={selectedProduct.name}
                className="h-full w-full object-contain p-3"
              />
              {displayImg && (
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-brand-navy/80 px-2.5 py-1.5 text-xs font-medium text-white opacity-90 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom
                </span>
              )}
            </button>
          </div>

          {/* Info & actions */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase text-brand-primary">
                {selectedProduct.category.name}
              </p>
              <h2 className="text-2xl font-bold text-brand-navy">{selectedProduct.name}</h2>
              <p className="text-sm text-slate-500 mt-1">
                Model: {selectedProduct.sku || "-"}
              </p>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-brand-navy">
                {formatRs(discountedPrice(price, discount))}
              </span>
              {discount > 0 && (
                <>
                  <span className="text-sm line-through text-slate-400">{formatRs(price)}</span>
                  <span className="text-xs font-bold text-amber-700">-{discount}%</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="h-9 w-9 rounded-lg border border-slate-300 flex items-center justify-center hover:bg-slate-50"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(999, q + 1))}
                className="h-9 w-9 rounded-lg border border-slate-300 flex items-center justify-center hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={addingId === selectedProduct.id}
                onClick={() => void handleAddToCart(selectedProduct, qty)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <ShoppingCart className="h-4 w-4" />
                Add to cart
              </button>
              <button
                type="button"
                onClick={() => startOrderFromProduct(selectedProduct, qty)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-brand-amber text-brand-navy text-sm font-bold hover:opacity-90"
              >
                Order
              </button>
            </div>
          </div>

          {/* Delivery, Policy & QR */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm text-sm space-y-1.5">
              <h3 className="font-bold text-brand-navy">Delivery Options</h3>
              <p className="text-slate-600">Delivery location: All over Nepal</p>
              <p className="text-slate-600">Home delivery: Available</p>
              <p className="text-slate-600">Delivery charges: Rs. 0</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm text-sm space-y-1.5">
              <h3 className="font-bold text-brand-navy">Refund Policy</h3>
              <div className="flex flex-col gap-1">
                <Link href="/#footer" className="text-brand-primary hover:underline">
                  Terms and conditions
                </Link>
                <Link href="/#footer" className="text-brand-primary hover:underline">
                  Return policy
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm text-center space-y-2">
              <h3 className="font-bold text-brand-navy text-sm">QR Code</h3>
              {activeQr ? (
                <button
                  type="button"
                  onClick={() => setZoomedImage({ url: activeQr, alt: "Payment QR Code" })}
                  className="group relative block w-full cursor-zoom-in"
                  aria-label="Enlarge Payment QR Code"
                >
                  <img
                    src={activeQr}
                    alt="Payment QR"
                    className="w-full max-w-[260px] max-h-72 h-auto mx-auto object-contain border border-slate-200 rounded-lg p-1.5 bg-white"
                  />
                  <span className="mt-2 inline-flex items-center justify-center gap-1 text-xs font-semibold text-brand-primary group-hover:underline">
                    <ZoomIn className="h-3.5 w-3.5" /> Click to enlarge &amp; scan
                  </span>
                </button>
              ) : (
                <div className="h-44 w-full border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-400">
                  QR Code
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Description box */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-2">
          <h3 className="text-lg font-bold text-brand-navy">Description</h3>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {selectedProduct.description || selectedProduct.shortDescription || "No description available."}
          </p>
        </div>

        {submitting && (
          <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl px-8 py-6 shadow-2xl flex flex-col items-center gap-3">
              <Spinner size="lg" />
              <p className="text-base font-bold text-brand-navy">Placing your order...</p>
            </div>
          </div>
        )}

        {zoomedImage && (
          <div
            className="fixed inset-0 !mt-0 z-[9999] bg-black/75 flex items-center justify-center p-4"
            onClick={() => setZoomedImage(null)}
          >
            <div
              className="relative bg-white rounded-2xl p-4 max-w-2xl w-full max-h-[90vh] flex flex-col items-center justify-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                className="absolute top-3 right-3 h-9 w-9 rounded-full bg-slate-100 hover:bg-slate-200 text-brand-navy flex items-center justify-center"
                aria-label="Close zoomed image"
              >
                <X className="h-5 w-5" />
              </button>
              <img
                src={zoomedImage.url}
                alt={zoomedImage.alt}
                className="max-h-[80vh] w-auto max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        )}

        {/* You may like other components */}
        {related.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-xl font-bold text-brand-navy">You may like other components</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {related.map((item) => (
                <div
                  key={item.id}
                  onClick={() => openDetail(item)}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:border-brand-primary cursor-pointer space-y-2"
                >
                  <div className="h-32 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden">
                    <ProductImage url={primaryUrl(item)} alt={item.name} />
                  </div>
                  <p className="text-[11px] font-semibold uppercase text-brand-primary">{item.category.name}</p>
                  <p className="font-bold text-sm text-brand-navy truncate">{item.name}</p>
                  <p className="font-bold text-sm text-brand-navy">
                    {formatRs(discountedPrice(Number(item.price), Number(item.discountPercent)))}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-3xl font-bold text-brand-navy">Browse Components</h1>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2 w-full sm:w-auto">
          <Search className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products"
            className="text-sm outline-none bg-transparent w-full sm:w-48"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rt-input w-full sm:w-auto"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </div>

      {loadError && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
          {loadError}
        </div>
      )}

      {loading ? (
        <CenteredSpinner className="py-16" />
      ) : visibleProducts.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No products found.
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleProducts.map((item) => {
              const isAdding = addingId === item.id;
              const isAdded = addedId === item.id;
              const price = Number(item.price);
              const discountPercent = Number(item.discountPercent);
              return (
                <div
                  key={item.id}
                  onClick={() => openDetail(item)}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:border-brand-primary transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-56 rounded-xl bg-white flex items-center justify-center mb-3 p-2 overflow-hidden border border-slate-100">
                      <ProductImage url={primaryUrl(item)} alt={item.name} />
                      {discountPercent > 0 && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-brand-navy text-white text-[11px] font-semibold">
                          -{discountPercent}%
                        </span>
                      )}
                    </div>
                    <p className="text-xs uppercase font-semibold text-brand-primary">{item.category.name}</p>
                    <h3 className="font-heading font-semibold text-base text-brand-navy mt-0.5">{item.name}</h3>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-nowrap items-center justify-between gap-2">
                    <div className="flex flex-col leading-tight shrink-0">
                      <span className="font-bold text-sm text-brand-navy whitespace-nowrap">
                        {formatRs(discountedPrice(price, discountPercent))}
                      </span>
                      {discountPercent > 0 && (
                        <span className="text-[11px] text-slate-400 line-through whitespace-nowrap">
                          {formatRs(price)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={isAdding || item.stockQuantity <= 0}
                        onClick={() => void handleAddToCart(item, 1)}
                        className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap disabled:opacity-50 ${
                          isAdded
                            ? "bg-emerald-600 text-white"
                            : "bg-brand-primary text-white hover:bg-blue-700"
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Added
                          </>
                        ) : isAdding ? (
                          <Spinner size="sm" />
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Add to Cart
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={item.stockQuantity <= 0}
                        onClick={() => startOrderFromProduct(item, 1)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-navy text-white text-[11px] font-semibold whitespace-nowrap hover:bg-slate-800 disabled:opacity-50"
                      >
                        Buy Component
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleCount < filtered.length && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((v) => v + 6)}
                className="px-6 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-brand-navy hover:bg-slate-50"
              >
                Load more
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function BrowseProductsPage() {
  return (
    <Suspense fallback={<CenteredSpinner className="py-16" />}>
      <BrowseProductsContent />
    </Suspense>
  );
}
