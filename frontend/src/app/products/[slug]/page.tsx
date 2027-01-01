"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  Loader2,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Truck,
  X,
  ZoomIn,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer, type FooterContact, type FooterPolicy, type FooterSocial } from "@/components/Footer";
import { useToast } from "@/components/Toast";
import { apiFetch } from "@/lib/api-client";
import { getSessionUser } from "@/lib/auth-client";
import { discountedPrice, formatRs } from "@/lib/catalog-data";

interface MediaItem {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary: boolean;
}

interface BulkPriceItem {
  id: string;
  minQty: number;
  maxQty: number | null;
  unitPrice: string | number;
}

interface BundleItem {
  id: string;
  quantity: number;
  componentProduct: {
    id: string;
    name: string;
    slug: string;
    price: string | number;
  };
}

interface ProductDetail {
  id: string;
  slug: string;
  name: string;
  sku?: string | null;
  type: "COMPONENT" | "KIT" | "PROJECT";
  shortDescription?: string | null;
  description?: string | null;
  price: string | number;
  discountPercent: string | number;
  stockQuantity: number;
  specs?: Record<string, string> | null;
  isBestseller?: boolean;
  isNew?: boolean;
  isPopular?: boolean;
  category: { id: string; name: string; slug: string };
  media: MediaItem[];
  bulkPrices: BulkPriceItem[];
  bundleComponents: BundleItem[];
}

interface CmsPayload {
  contacts: FooterContact[];
  socialIcons: FooterSocial[];
  policies: FooterPolicy[];
}

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const slug = params?.slug ?? "";

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductDetail[]>([]);
  const [cms, setCms] = useState<CmsPayload>({ contacts: [], socialIcons: [], policies: [] });
  const [activeImg, setActiveImg] = useState("");
  const [imgFailed, setImgFailed] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState("50% 50%");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [qtyInput, setQtyInput] = useState("1");
  const [adding, setAdding] = useState(false);
  const [buying, setBuying] = useState(false);
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(Boolean(getSessionUser()));
  }, []);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError("");
    setImgFailed(false);

    Promise.all([
      apiFetch<{ product: ProductDetail }>(`/catalog/products/${encodeURIComponent(slug)}`),
      apiFetch<{ products: ProductDetail[] }>("/catalog/products").catch(() => ({ products: [] })),
      apiFetch<CmsPayload>("/cms/overview").catch(() => ({ contacts: [], socialIcons: [], policies: [] })),
    ])
      .then(([prodRes, allRes, cmsRes]) => {
        const p = prodRes.product;
        setProduct(p);
        const primary = p.media?.find((m) => m.isPrimary)?.url || p.media?.[0]?.url || "";
        setActiveImg(primary);
        setQty(1);
        setQtyInput("1");
        setRelated(
          allRes.products
            .filter((item) => item.slug !== p.slug && item.category.slug === p.category.slug)
            .slice(0, 4)
        );
        setCms({
          contacts: cmsRes.contacts ?? [],
          socialIcons: cmsRes.socialIcons ?? [],
          policies: cmsRes.policies ?? [],
        });
      })
      .catch((err: Error) => {
        setError(err.message || "Product not found.");
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const handleAddToCart = async () => {
    if (!product) return;
    const user = getSessionUser();
    if (!user) {
      showToast({
        type: "error",
        title: "Login Required",
        message: "Please log in to add items to your cart.",
      });
      router.push("/login");
      return;
    }

    setAdding(true);
    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId: product.id, quantity: qty }),
      });
      setAdded(true);
      setTimeout(() => setAdded(false), 1800);
      showToast({
        type: "success",
        title: "Added to Cart",
        message: `Added ${qty} × ${product.name} to your cart.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Could Not Add to Cart",
        message: (err as Error).message,
      });
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = () => {
    if (!product) return;
    const user = getSessionUser();
    if (!user) {
      showToast({
        type: "error",
        title: "Login Required",
        message: "Please log in to continue to checkout.",
      });
      router.push("/login");
      return;
    }

    setBuying(true);
    router.push(
      `/dashboard/products?step=shipping&productId=${encodeURIComponent(product.id)}&qty=${qty}`
    );
  };

  const price = product ? Number(product.price) : 0;
  const discount = product ? Number(product.discountPercent) : 0;
  const regularNetPrice = discountedPrice(price, discount);
  const maxAllowedQty = product ? Math.max(1, product.stockQuantity || 999) : 999;

  // Match active bulk tier for current quantity
  const sortedTiers = (product?.bulkPrices ?? [])
    .slice()
    .sort((a, b) => a.minQty - b.minQty);
  const matchedTier = sortedTiers.find(
    (t) => qty >= t.minQty && (t.maxQty === null || t.maxQty === undefined || qty <= t.maxQty)
  );
  const effectiveUnitPrice = matchedTier
    ? discountedPrice(Number(matchedTier.unitPrice), discount)
    : regularNetPrice;

  const setQuantityValue = (raw: number, notifyIfExceeded = false) => {
    if (notifyIfExceeded && raw > maxAllowedQty) {
      showToast({
        type: "error",
        title: "Stock Limit Reached",
        message: `Only ${maxAllowedQty.toLocaleString()} units are currently available in stock.`,
      });
    }
    const clamped = Math.min(maxAllowedQty, Math.max(1, Math.floor(raw) || 1));
    setQty(clamped);
    setQtyInput(String(clamped));
  };

  const maxQtyDigits = String(maxAllowedQty).length;

  const handleMouseMoveZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  };

  const mediaList = product?.media ?? [];
  const currentMediaIndex = Math.max(
    0,
    mediaList.findIndex((m) => m.url === activeImg)
  );
  const goMedia = (step: number) => {
    if (mediaList.length <= 1) return;
    const nextIdx = (currentMediaIndex + step + mediaList.length) % mediaList.length;
    setActiveImg(mediaList[nextIdx].url);
    setImgFailed(false);
  };

  const specEntries =
    product?.specs && typeof product.specs === "object"
      ? Object.entries(product.specs).filter(([k, v]) => k && v)
      : [];

  return (
    <div className="min-h-screen flex flex-col bg-brand-bg">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10 page-enter">
        {/* Top bar */}
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-brand-navy hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        </div>

        {loading ? (
          <div className="grid lg:grid-cols-2 gap-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
            <div className="h-96 rounded-xl bg-slate-100 animate-pulse" />
            <div className="space-y-4">
              <div className="h-6 w-28 bg-slate-100 rounded animate-pulse" />
              <div className="h-10 w-3/4 bg-slate-100 rounded animate-pulse" />
              <div className="h-20 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-12 w-48 bg-slate-100 rounded animate-pulse" />
            </div>
          </div>
        ) : error || !product ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4">
            <Package className="h-12 w-12 text-slate-300 mx-auto" />
            <h1 className="text-2xl font-bold text-brand-navy">Product Not Found</h1>
            <p className="text-sm text-slate-500">{error || "This product may have been removed."}</p>
            <Link
              href="/#store"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700"
            >
              Browse Store
            </Link>
          </div>
        ) : (
          <>
            {/* Main E-Commerce Product Card */}
            <section className="grid lg:grid-cols-12 gap-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
              {/* Gallery with Hover Zoom & Click Lightbox */}
              <div className="lg:col-span-5 space-y-3">
                <div
                  onMouseEnter={() => activeImg && !imgFailed && setZoomActive(true)}
                  onMouseLeave={() => setZoomActive(false)}
                  onMouseMove={handleMouseMoveZoom}
                  onClick={() => activeImg && !imgFailed && setLightboxOpen(true)}
                  className={`aspect-square rounded-2xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden relative group ${
                    activeImg && !imgFailed ? "cursor-zoom-in" : ""
                  }`}
                >
                  {activeImg && !imgFailed ? (
                    <img
                      src={activeImg}
                      alt={product.name}
                      onError={() => setImgFailed(true)}
                      style={{
                        transformOrigin: zoomOrigin,
                        transform: zoomActive ? "scale(2.1)" : "scale(1)",
                      }}
                      className="h-full w-full object-contain p-3 bg-white transition-transform duration-150 ease-out"
                    />
                  ) : (
                    <Package className="h-20 w-20 text-brand-primary/50" />
                  )}
                  {discount > 0 && (
                    <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-brand-amber text-brand-navy text-xs font-bold shadow-sm pointer-events-none">
                      -{discount}% OFF
                    </span>
                  )}
                  {product.isBestseller && (
                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-brand-navy text-white text-xs font-bold pointer-events-none">
                      Bestseller
                    </span>
                  )}
                  {activeImg && !imgFailed && (
                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold opacity-90 group-hover:opacity-100 pointer-events-none">
                      <ZoomIn className="h-3.5 w-3.5" /> Hover or click to zoom
                    </span>
                  )}
                </div>

                {product.media.length > 1 && (
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {product.media.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setActiveImg(m.url);
                          setImgFailed(false);
                        }}
                        className={`h-20 w-20 rounded-xl border-2 overflow-hidden shrink-0 bg-white transition-all ${
                          activeImg === m.url
                            ? "border-brand-primary ring-2 ring-brand-primary/20"
                            : "border-slate-300 hover:border-slate-500"
                        }`}
                      >
                        <img
                          src={m.url}
                          alt={m.altText || product.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Details & Purchase Panel */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                <div className="space-y-4">


                  <div>
                    <h1 className="text-3xl sm:text-4xl font-bold text-brand-navy leading-tight">
                      {product.name}
                    </h1>
                    {isLoggedIn && product.shortDescription && (
                      <div
                        className="text-black text-base mt-2 leading-relaxed overflow-hidden [&_strong]:font-bold [&_strong]:text-black [&_em]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li>p]:inline [&_img]:max-w-[260px] [&_img]:max-h-48 [&_img]:w-auto [&_img]:h-auto [&_img]:object-contain [&_img]:rounded-xl [&_img]:my-2 [&_a]:text-brand-primary [&_a]:underline"
                        dangerouslySetInnerHTML={{ __html: product.shortDescription }}
                      />
                    )}
                  </div>

                  {isLoggedIn ? (
                    <>
                      {/* Price Block */}
                      <div className="p-4 rounded-xl bg-brand-bg border border-slate-200 flex flex-wrap items-baseline gap-3">
                        <span className="text-3xl font-bold text-brand-navy">{formatRs(effectiveUnitPrice)}</span>
                        {matchedTier ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold">
                            Bulk price applied
                          </span>
                        ) : discount > 0 ? (
                          <>
                            <span className="text-lg font-medium text-slate-900 line-through">{formatRs(price)}</span>
                            <span className="px-2.5 py-1 rounded-md bg-amber-200 text-black text-sm font-bold">
                              Save {formatRs(price - regularNetPrice)} ({discount}%)
                            </span>
                          </>
                        ) : null}
                      </div>

                      {/* Compact Interactive Bulk Pricing Tiers */}
                      {sortedTiers.length > 0 && (
                        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                          <div className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
                            <span className="text-xs font-bold text-brand-navy">Bulk Quantity Pricing</span>
                            <span className="text-[11px] text-amber-800 font-medium">Click a tier to apply</span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {sortedTiers.map((tier) => {
                              const tierNet = discountedPrice(Number(tier.unitPrice), discount);
                              const isActive = matchedTier?.id === tier.id;
                              const savePerUnit = Math.max(0, regularNetPrice - tierNet);
                              return (
                                <button
                                  key={tier.id}
                                  type="button"
                                  onClick={() => setQuantityValue(tier.minQty)}
                                  className={`w-full px-3.5 py-2 flex items-center justify-between text-left text-xs transition-colors ${
                                    isActive
                                      ? "bg-blue-50 text-brand-navy font-bold"
                                      : "hover:bg-slate-50 text-slate-700"
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <span>
                                      {tier.maxQty ? `${tier.minQty}–${tier.maxQty} pcs` : `${tier.minQty}+ pcs`}
                                    </span>
                                    {isActive && (
                                      <span className="px-1.5 py-0.5 rounded bg-brand-primary text-white text-[10px] font-bold">
                                        Active
                                      </span>
                                    )}
                                  </span>
                                  <span className="flex items-center gap-3">
                                    {savePerUnit > 0 && (
                                      <span className="text-emerald-700 font-semibold">
                                        Save {formatRs(savePerUnit)}/pc
                                      </span>
                                    )}
                                    <span className="font-bold text-brand-navy">{formatRs(tierNet)} / pc</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Stock Status */}
                      <div className="flex items-center gap-2 text-sm">
                        <CheckCircle2
                          className={`h-4 w-4 ${product.stockQuantity > 0 ? "text-emerald-600" : "text-red-500"}`}
                        />
                        <span
                          className={`font-semibold ${
                            product.stockQuantity > 0 ? "text-emerald-700" : "text-red-600"
                          }`}
                        >
                          {product.stockQuantity > 0
                            ? `In Stock (${product.stockQuantity} available)`
                            : "Currently Out of Stock"}
                        </span>
                      </div>

                      {/* Quantity + Action Buttons */}
                      <div className="pt-2 space-y-4">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="text-base font-bold text-black">Quantity</span>
                          <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setQuantityValue(qty - 1)}
                              className="h-12 w-12 flex items-center justify-center hover:bg-slate-50 text-black"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-5 w-5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={maxQtyDigits}
                              value={qtyInput}
                              onChange={(e) => {
                                const digitsOnly = e.target.value.replace(/\D/g, "");
                                if (digitsOnly.length > maxQtyDigits) {
                                  showToast({
                                    type: "error",
                                    title: "Stock Limit Reached",
                                    message: `Only ${maxAllowedQty.toLocaleString()} units are currently available in stock.`,
                                  });
                                  return;
                                }
                                if (digitsOnly === "") {
                                  setQtyInput("");
                                  return;
                                }
                                const num = Number(digitsOnly);
                                if (num > maxAllowedQty) {
                                  setQuantityValue(maxAllowedQty, true);
                                  return;
                                }
                                if (num >= 1) {
                                  setQty(num);
                                  setQtyInput(digitsOnly);
                                } else {
                                  setQtyInput(digitsOnly);
                                }
                              }}
                              onBlur={() => setQuantityValue(Number(qtyInput), true)}
                              aria-label="Quantity"
                              className="w-24 h-12 text-center font-bold text-lg text-black outline-none border-x border-slate-200"
                            />
                            <button
                              type="button"
                              onClick={() => setQuantityValue(qty + 1, true)}
                              className="h-12 w-12 flex items-center justify-center hover:bg-slate-50 text-black"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-5 w-5" />
                            </button>
                          </div>
                          <span className="text-base font-bold text-black">
                            Total:{" "}
                            <strong className="text-black text-xl font-extrabold">
                              {formatRs(effectiveUnitPrice * qty)}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-3 pt-1">
                          <button
                            type="button"
                            disabled={adding || buying || product.stockQuantity <= 0}
                            onClick={() => void handleAddToCart()}
                            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-colors disabled:opacity-90 ${
                              added
                                ? "bg-emerald-600 text-white"
                                : adding
                                ? "bg-blue-200 text-black"
                                : "bg-brand-primary text-white hover:bg-blue-700"
                            }`}
                          >
                            {added ? (
                              <>
                                <Check className="h-4 w-4" /> Added to Cart
                              </>
                            ) : adding ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin text-black" />
                                <span className="text-black font-bold">Adding...</span>
                              </>
                            ) : (
                              <>
                                <ShoppingCart className="h-4 w-4" /> Add to Cart
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={adding || buying || product.stockQuantity <= 0}
                            onClick={handleBuyNow}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-brand-amber text-black text-sm font-bold hover:opacity-90 disabled:opacity-90"
                          >
                            {buying ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin text-black" />
                                <span className="text-black font-bold">Loading...</span>
                              </>
                            ) : (
                              "Buy Now"
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="pt-2">
                      <Link
                        href="/login"
                        className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                      >
                        Login to see price
                      </Link>
                    </div>
                  )}
                </div>

                {/* Delivery & Trust Strip */}
                {isLoggedIn && (
                  <div className="grid sm:grid-cols-2 gap-3.5 pt-5 border-t border-slate-200 text-sm font-medium text-slate-900">
                    <div className="flex items-center gap-2.5">
                      <Truck className="h-5 w-5 text-brand-primary shrink-0" />
                      <span>Delivery available all over Nepal</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="h-5 w-5 text-brand-primary shrink-0" />
                      <span>eSewa, Khalti, Bank &amp; Cash on Delivery</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-5 w-5 text-brand-primary shrink-0" />
                      <span>Downloadable PDF &amp; Excel VAT invoice</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-5 w-5 text-brand-primary shrink-0" />
                      <span>Tested quality by Robotech Nepal</span>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Description, Specs & Bulk Pricing */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className={`${specEntries.length > 0 ? "lg:col-span-7" : "lg:col-span-12"} space-y-6`}>
                {isLoggedIn && product.description && (
                  <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-2">
                    <h2 className="text-xl font-bold text-brand-navy">Product Description</h2>
                    <div
                      className="text-sm text-black leading-relaxed space-y-2 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:text-brand-navy [&_h1]:mt-4 [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-brand-navy [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-brand-navy [&_h3]:mt-2.5 [&_h3]:mb-1 [&_p]:leading-relaxed [&_strong]:font-bold [&_strong]:text-black [&_em]:italic [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1 [&_li>p]:inline [&_a]:text-brand-primary [&_a]:underline [&_img]:max-w-md [&_img]:max-h-80 [&_img]:w-auto [&_img]:h-auto [&_img]:object-contain [&_img]:rounded-xl [&_img]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-black"
                      dangerouslySetInnerHTML={{ __html: product.description }}
                    />
                  </section>
                )}

                {product.bundleComponents.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="text-xl font-bold text-brand-navy">What&apos;s Included in This Kit</h2>
                    <div className="rt-table-wrap">
                      <table className="rt-table">
                        <thead>
                          <tr>
                            <th className="w-16">S.N</th>
                            <th>Component</th>
                            <th className="w-24 text-center">Qty</th>
                          </tr>
                        </thead>
                        <tbody>
                          {product.bundleComponents.map((b, idx) => (
                            <tr key={b.id}>
                              <td>{idx + 1}</td>
                              <td className="font-semibold text-brand-navy">
                                <Link
                                  href={`/products/${b.componentProduct.slug}`}
                                  className="hover:text-brand-primary hover:underline"
                                >
                                  {b.componentProduct.name}
                                </Link>
                              </td>
                              <td className="text-center font-semibold">{b.quantity}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>

              {specEntries.length > 0 && (
                <div className="lg:col-span-5 space-y-6">
                  <section className="space-y-3">
                    <h2 className="text-xl font-bold text-brand-navy">Specifications</h2>
                    <div className="rt-table-wrap">
                      <table className="rt-table">
                        <thead>
                          <tr>
                            <th>Specification</th>
                            <th>Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {specEntries.map(([key, value]) => (
                            <tr key={key}>
                              <td className="font-semibold text-brand-navy">{key}</td>
                              <td>{String(value)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}
            </div>

            {/* Related Products */}
            {related.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-2xl font-bold text-brand-navy">Related Products</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {related.map((item) => {
                    const thumb =
                      item.media?.find((m) => m.isPrimary)?.url || item.media?.[0]?.url;
                    return (
                      <Link
                        key={item.id}
                        href={`/products/${item.slug}`}
                        className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:border-brand-primary transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="h-48 rounded-xl bg-white border border-slate-100 flex items-center justify-center overflow-hidden mb-3">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={item.name}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-contain p-2"
                              />
                            ) : (
                              <Package className="h-8 w-8 text-brand-primary/60" />
                            )}
                          </div>
                          <p className="text-[11px] font-semibold uppercase text-brand-primary">
                            {item.category.name}
                          </p>
                          <h3 className="font-bold text-sm text-brand-navy mt-0.5 line-clamp-1">
                            {item.name}
                          </h3>
                        </div>
                        <p className="font-bold text-brand-navy text-sm mt-3">
                          {formatRs(discountedPrice(Number(item.price), Number(item.discountPercent)))}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer
        contacts={cms.contacts}
        policies={cms.policies}
        socialIcons={cms.socialIcons}
      />

      {/* Fullscreen Image Zoom Lightbox */}
      {lightboxOpen && activeImg && (
        <div
          className="fixed inset-0 z-[110] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close zoom viewer"
            className="absolute top-5 right-5 h-10 w-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>

          {mediaList.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goMedia(-1);
                }}
                aria-label="Previous image"
                className="absolute left-4 sm:left-6 h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goMedia(1);
                }}
                aria-label="Next image"
                className="absolute right-4 sm:right-6 h-11 w-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            className="max-w-4xl max-h-[85vh] w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activeImg}
              alt={product?.name || "Product image"}
              className="max-h-[78vh] w-auto max-w-full rounded-xl bg-white object-contain shadow-2xl"
            />
            {product && mediaList.length > 1 && (
              <p className="text-xs text-slate-300 font-medium">
                {product.name} — {currentMediaIndex + 1} / {mediaList.length}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
