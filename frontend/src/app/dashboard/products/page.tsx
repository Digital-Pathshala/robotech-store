"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Minus, Package, Plus, Search, ShoppingCart } from "lucide-react";
import { discountedPrice, formatRs } from "@/lib/catalog-data";
import { getSessionUser } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

interface ApiMedia {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary: boolean;
}

interface ApiProduct {
  id: string;
  slug: string;
  name: string;
  type: "COMPONENT" | "KIT" | "PROJECT";
  price: string | number;
  discountPercent: string | number;
  stockQuantity: number;
  shortDescription?: string | null;
  category: { name: string; slug: string };
  media?: ApiMedia[];
}

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
}

interface ProductItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: string;
  price: number;
  discountPercent: number;
  stockQuantity: number;
  description: string;
  media: ApiMedia[];
}

function ProductImage({
  url,
  alt,
  className = "h-full w-full object-cover",
}: {
  url?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <Package className="h-10 w-10 text-brand-primary/70" />;
  }
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function BrowseProductsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loggedIn, setLoggedIn] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeImageUrl, setActiveImageUrl] = useState<string>("");
  const [qty, setQty] = useState(1);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);

  useEffect(() => {
    const user = getSessionUser();
    setLoggedIn(Boolean(user));

    Promise.all([
      apiFetch<{ categories: ApiCategory[] }>("/catalog/categories"),
      apiFetch<{ products: ApiProduct[] }>("/catalog/products"),
    ])
      .then(([catRes, prodRes]) => {
        setCategories(catRes.categories);
        setProducts(
          prodRes.products.map((p) => {
            const media = p.media ?? [];
            return {
              id: p.id,
              slug: p.slug,
              name: p.name,
              category: p.category.name,
              categorySlug: p.category.slug,
              price: Number(p.price),
              discountPercent: Number(p.discountPercent),
              stockQuantity: p.stockQuantity ?? 0,
              description: p.shortDescription || "",
              media,
            };
          })
        );
      })
      .catch((err: Error) => setLoadError(err.message))
      .finally(() => setLoading(false));

    if (user) {
      apiFetch<{ items: { quantity: number }[] }>("/cart")
        .then((cart) => {
          setCartCount(cart.items.reduce((sum, i) => sum + i.quantity, 0));
        })
        .catch(() => {});
    }
  }, []);

  const addToCart = async (productId: string, name: string, quantity = 1) => {
    if (!loggedIn) {
      showToast({
        type: "error",
        title: "Login Required",
        message: "Please log in to add products to your cart.",
      });
      return;
    }
    setAddingId(productId);
    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId, quantity }),
      });
      setCartCount((prev) => prev + quantity);
      setAddedId(productId);
      setTimeout(() => {
        setAddedId((curr) => (curr === productId ? null : curr));
      }, 1500);
      showToast({
        type: "success",
        title: "Added to Cart",
        message: `Added ${quantity} × ${name} to your cart.`,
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

  const items = products.filter((i) => {
    const matchSearch = i.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === "all" || i.categorySlug === category;
    return matchSearch && matchCat;
  });

  const selected = products.find((i) => i.id === selectedId);
  const primaryUrl = (item: ProductItem) =>
    item.media.find((m) => m.isPrimary)?.url || item.media[0]?.url;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-navy">Browse products</h1>
          <p className="text-sm text-slate-500">Browse our latest robotics components and kits.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-brand-surface border border-slate-200 rounded-xl px-3 py-2 shadow-sm">
            <Search className="h-4 w-4 text-slate-400 mr-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products"
              className="text-sm outline-none bg-transparent w-44"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-brand-surface border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none shadow-sm"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <Link
            href="/dashboard/carts"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-navy text-white text-xs font-semibold hover:bg-slate-800 shadow-sm"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Cart {cartCount > 0 ? `(${cartCount})` : ""}
          </Link>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2.5">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-brand-surface rounded-xl border border-slate-200 p-4 h-64 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No products found.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const isAdding = addingId === item.id;
            const isAdded = addedId === item.id;
            const img = primaryUrl(item);
            return (
              <div
                key={item.id}
                className="bg-brand-surface rounded-xl border border-slate-200 p-4 shadow-sm hover:border-brand-primary transition-all cursor-pointer flex flex-col justify-between"
                onClick={() => {
                  router.push(`/products/${item.slug}`);
                }}
              >
                <div>
                  <div className="h-40 rounded-xl bg-blue-50/70 flex items-center justify-center mb-3 relative overflow-hidden border border-slate-100">
                    <ProductImage url={img} alt={item.name} />
                    {item.discountPercent > 0 && loggedIn && (
                      <span className="absolute top-2 right-2 bg-brand-amber text-brand-navy text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                        -{item.discountPercent}%
                      </span>
                    )}
                    {item.stockQuantity <= 0 && (
                      <span className="absolute bottom-2 left-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                        Out of stock
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] uppercase font-semibold text-brand-primary">{item.category}</p>
                  <h3 className="font-heading font-semibold text-base text-brand-navy">{item.name}</h3>
                  {item.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">{item.description}</p>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {loggedIn ? (
                    <>
                      <div>
                        <span className="font-bold text-sm text-brand-navy">
                          {formatRs(discountedPrice(item.price, item.discountPercent))}
                        </span>
                        {item.discountPercent > 0 && (
                          <span className="ml-1.5 text-xs line-through text-slate-400">
                            {formatRs(item.price)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isAdding || item.stockQuantity <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          void addToCart(item.id, item.name, 1);
                        }}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 ${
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
                          "Adding..."
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Add
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <Link
                      href="/login"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs font-semibold text-brand-primary hover:underline"
                    >
                      Login to see price
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="bg-brand-surface rounded-xl border border-brand-primary/40 p-6 shadow-sm">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="space-y-3">
              <div className="h-56 rounded-xl bg-blue-50 flex items-center justify-center overflow-hidden border border-slate-200">
                <ProductImage
                  url={activeImageUrl || primaryUrl(selected)}
                  alt={selected.name}
                  className="h-full w-full object-contain bg-white p-2"
                />
              </div>
              {selected.media.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {selected.media.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveImageUrl(m.url)}
                      className={`h-14 w-14 rounded-lg border overflow-hidden shrink-0 ${
                        (activeImageUrl || primaryUrl(selected)) === m.url
                          ? "border-brand-primary ring-2 ring-brand-primary/20"
                          : "border-slate-200"
                      }`}
                    >
                      <img src={m.url} alt={selected.name} loading="lazy" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase text-brand-primary">{selected.category}</p>
                  <h2 className="font-heading text-2xl font-bold text-brand-navy">{selected.name}</h2>
                  <p className="text-sm text-slate-600 mt-1">{selected.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-xs text-slate-500 hover:text-brand-navy"
                >
                  Close
                </button>
              </div>
              {loggedIn ? (
                <>
                  <p className="font-heading text-xl font-bold text-brand-navy">
                    {formatRs(discountedPrice(selected.price, selected.discountPercent))}
                    {selected.discountPercent > 0 && (
                      <span className="ml-2 text-sm text-brand-amber">
                        ({selected.discountPercent}% off)
                      </span>
                    )}
                  </p>
                  <p className={`text-xs font-semibold ${selected.stockQuantity > 0 ? "text-emerald-700" : "text-red-600"}`}>
                    {selected.stockQuantity > 0 ? `In stock (${selected.stockQuantity} available)` : "Out of stock"}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="h-9 w-9 rounded-lg border border-slate-300 flex items-center justify-center hover:bg-slate-50"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center font-semibold text-sm">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(999, q + 1))}
                      className="h-9 w-9 rounded-lg border border-slate-300 flex items-center justify-center hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={addingId === selected.id || selected.stockQuantity <= 0}
                      onClick={() => void addToCart(selected.id, selected.name, qty)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      {addingId === selected.id ? "Adding..." : "Add to cart"}
                    </button>
                    <Link
                      href="/dashboard/carts"
                      className="px-4 py-2 rounded-xl border border-brand-primary text-brand-primary text-sm font-semibold hover:bg-blue-50"
                    >
                      Go to Cart
                    </Link>
                  </div>
                </>
              ) : (
                <Link href="/login" className="inline-block text-sm font-semibold text-brand-primary hover:underline">
                  Login to see price and place an order
                </Link>
              )}
              <p className="text-xs text-slate-500">
                Delivery Location: All over Nepal · Home Delivery available · Terms &amp; Refund Policy apply.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
