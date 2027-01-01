"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  FileText,
  Layers,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer, type FooterContact, type FooterPolicy, type FooterSocial } from "@/components/Footer";
import { useToast } from "@/components/Toast";
import { getSessionUser } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { discountedPrice, formatRs } from "@/lib/catalog-data";

interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isActive: boolean;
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
  isBestseller?: boolean;
  isNew?: boolean;
  isPopular?: boolean;
  isActive: boolean;
  category: { name: string; slug: string };
  media?: { id: string; url: string; altText?: string | null; isPrimary: boolean }[];
}

interface ApiService {
  id: string;
  title: string;
  description: string;
  isActive: boolean;
}

interface ApiInstitute {
  id: string;
  name: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  isActive: boolean;
}

interface ApiBasicContent {
  key: string;
  value: string;
}

interface CmsOverviewPayload {
  contacts: FooterContact[];
  socialIcons: FooterSocial[];
  policies: FooterPolicy[];
  institutes: ApiInstitute[];
  services: ApiService[];
  basicContent: ApiBasicContent[];
}

export default function LandingPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [cms, setCms] = useState<CmsOverviewPayload>({
    contacts: [],
    socialIcons: [],
    policies: [],
    institutes: [],
    services: [],
    basicContent: [],
  });

  useEffect(() => {
    setIsLoggedIn(Boolean(getSessionUser()));
    Promise.all([
      apiFetch<{ categories: ApiCategory[] }>("/catalog/categories").catch(() => ({ categories: [] })),
      apiFetch<{ products: ApiProduct[] }>("/catalog/products").catch(() => ({ products: [] })),
      apiFetch<CmsOverviewPayload>("/cms/overview").catch(() => ({
        contacts: [],
        socialIcons: [],
        policies: [],
        institutes: [],
        services: [],
        basicContent: [],
      })),
    ]).then(([catRes, prodRes, cmsRes]) => {
      setCategories(catRes.categories.filter((c) => c.isActive));
      setProducts(prodRes.products.filter((p) => p.isActive));
      setCms({
        ...cmsRes,
        institutes: (cmsRes.institutes ?? []).filter((i) => i.isActive),
        services: (cmsRes.services ?? []).filter((s) => s.isActive),
      });
    }).finally(() => {
      setLoadingProducts(false);
    });
  }, []);

  const heroTitle =
    cms.basicContent?.find((b) => b.key === "hero_title")?.value ||
    "Build Faster With Verified Robotics Kits & Components";

  const filteredProducts = products.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesCategory = activeCategory === "all" || item.category.slug === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const handleAddToCart = async (productId: string, name: string) => {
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
    setAddingId(productId);
    try {
      await apiFetch("/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId, quantity: 1 }),
      });
      setAddedId(productId);
      setTimeout(() => {
        setAddedId((curr) => (curr === productId ? null : curr));
      }, 1500);
      showToast({
        type: "success",
        title: "Added to Cart",
        message: `Added 1 × ${name} to your cart.`,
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

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar onSearch={setSearchQuery} />

      <main className="flex-1">
        {/* 1. Home (Hero) */}
        <section id="home" className="scroll-mt-16 bg-brand-navy text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-10 items-center">
            <div>
              <h2 className="text-4xl sm:text-5xl font-bold leading-tight mb-4">
                Everything you need to build something that moves.
              </h2>
              <h3 className="text-slate-300 text-base sm:text-lg font-normal mb-8">
                Robotics kits, electronic components, STEM learning tools and school stationery, delivered across Nepal. Made for students, makers and institutions.
              </h3>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="#store"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-primary text-white font-semibold hover:bg-blue-700 transition-colors"
                >
                  Shop all components <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="#store"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors"
                >
                  Find parts for a project
                </Link>
              </div>
            </div>

            <div className="flex items-center justify-center">
              <img
                src="/Young STEM Team Building a Robot.png"
                alt="Young STEM Team Building a Robot"
                className="w-full max-w-sm lg:max-w-md h-auto object-contain"
              />
            </div>
          </div>
        </section>

        {/* 2. Robotics kits (Shop the Store) */}
        {(loadingProducts || products.length > 0) && (
          <section id="robotics-kits" className="scroll-mt-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
            <div id="store" className="scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <Link href="/dashboard/products" className="hover:text-brand-primary transition-colors">
                    <h2 className="text-3xl font-bold text-brand-navy hover:text-brand-primary transition-colors">
                      Shop Components
                    </h2>
                  </Link>
                  {!loadingProducts && (
                    <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center bg-white rounded-xl px-3 py-1.5 border border-slate-400 focus-within:border-black">
                      <Search className="h-4 w-4 text-black mr-2 shrink-0" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search components..."
                        className="bg-transparent text-sm text-black placeholder:text-black outline-none w-44 sm:w-56"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveCategory("all")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        activeCategory === "all"
                          ? "bg-brand-primary text-white"
                          : "bg-brand-surface border border-slate-200 text-slate-700"
                      }`}
                    >
                      All
                    </button>
                    {categories.slice(0, 4).map((c) => (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => setActiveCategory(c.slug)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          activeCategory === c.slug
                            ? "bg-brand-primary text-white"
                            : "bg-brand-surface border border-slate-200 text-slate-700"
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                    </div>
                  </div>
                  )}
                </div>

                {loadingProducts ? (
                  <div className="space-y-6">
                    <div className="flex items-center justify-center gap-3 py-6 text-slate-600">
                      <span className="h-6 w-6 rounded-full border-2 border-brand-primary border-t-transparent animate-spin" />
                      <span className="text-sm font-medium">Loading components...</span>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {Array.from({ length: 6 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="bg-brand-surface rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between animate-pulse"
                        >
                          <div>
                            <div className="h-44 rounded-xl bg-slate-100 mb-4" />
                            <div className="h-3 w-20 rounded bg-slate-100 mb-2" />
                            <div className="h-5 w-3/4 rounded bg-slate-200 mb-2" />
                            <div className="h-3 w-full rounded bg-slate-100 mb-1" />
                            <div className="h-3 w-2/3 rounded bg-slate-100" />
                          </div>
                          <div className="mt-4 pt-4 border-t border-slate-100">
                            <div className="h-9 w-full rounded-xl bg-slate-100" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProducts.map((item) => {
                    const price = Number(item.price);
                    const discountPercent = Number(item.discountPercent);
                    const badge = item.isBestseller
                      ? "Bestseller"
                      : item.isPopular
                        ? "Popular"
                        : item.isNew
                          ? "New"
                          : null;

                    return (
                      <div
                        key={item.id}
                        onClick={() => router.push(`/products/${item.slug}`)}
                        className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm hover:border-brand-primary transition-all cursor-pointer flex flex-col justify-between"
                      >
                        <div>
                          <div className="h-56 rounded-xl bg-white border border-slate-200 mb-4 flex items-center justify-center relative overflow-hidden p-2">
                            {item.media?.[0]?.url ? (
                              <img
                                src={item.media[0].url}
                                alt={item.media[0].altText || item.name}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <Package className="h-12 w-12 text-brand-primary/60" />
                            )}
                            {badge && (
                              <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-brand-amber text-brand-navy text-[11px] font-bold">
                                {badge}
                              </span>
                            )}
                            {discountPercent > 0 && (
                              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-brand-navy text-white text-[11px] font-semibold">
                                -{discountPercent}%
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-blue-900 uppercase tracking-wide">
                            {item.category.name}
                          </p>
                          <h3 className="text-lg font-semibold text-brand-navy mt-0.5 hover:text-brand-primary transition-colors">
                            {item.name}
                          </h3>
                          {item.shortDescription && (
                            <p className="text-sm text-slate-900 mt-1 line-clamp-2">
                              {item.shortDescription.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-nowrap items-center justify-between gap-2">
                          {isLoggedIn ? (
                            <>
                              <div className="flex flex-col leading-tight shrink-0">
                                <span className="text-base font-bold text-brand-navy whitespace-nowrap">
                                  {formatRs(discountedPrice(price, discountPercent))}
                                </span>
                                {discountPercent > 0 && (
                                  <span className="text-[11px] font-medium text-slate-900 line-through whitespace-nowrap">
                                    {formatRs(price)}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  disabled={addingId === item.id || item.stockQuantity <= 0}
                                  onClick={() => void handleAddToCart(item.id, item.name)}
                                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-colors disabled:opacity-50 ${
                                    addedId === item.id
                                      ? "bg-emerald-600 text-white"
                                      : "bg-brand-primary text-white hover:bg-blue-700"
                                  }`}
                                >
                                  {addedId === item.id ? (
                                    <>
                                      <Check className="h-3.5 w-3.5" /> Added
                                    </>
                                  ) : addingId === item.id ? (
                                    "Adding..."
                                  ) : (
                                    <>
                                      <Plus className="h-3.5 w-3.5" /> Add to Cart
                                    </>
                                  )}
                                </button>
                                <Link
                                  href={`/products/${item.slug}`}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl border border-brand-navy bg-brand-navy text-white text-[11px] font-semibold whitespace-nowrap hover:bg-slate-800 transition-colors"
                                >
                                  Buy Component
                                </Link>
                              </div>
                            </>
                          ) : (
                            <div className="w-full" onClick={(e) => e.stopPropagation()}>
                              <Link
                                href="/login"
                                className="w-full inline-flex items-center justify-center px-3 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                              >
                                Login to see price
                              </Link>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}

                {!loadingProducts && (
                <div className="mt-8 text-center">
                  <Link
                    href="/dashboard/products"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-brand-primary text-brand-primary font-semibold hover:bg-blue-50"
                  >
                    View More Components <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                )}
              </div>
          </section>
        )}

        {/* 4. School Partners */}
        {cms.institutes.length > 0 && (
          <section id="schools-institutes" className="scroll-mt-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h2 className="text-3xl font-bold text-brand-navy text-center mb-8">
              Our School Partners
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
              {cms.institutes.map((inst) => (
                <div
                  key={inst.id}
                  title={inst.name}
                  className="h-28 w-28 sm:h-32 sm:w-32 rounded-full bg-white border border-slate-200 shadow-sm flex flex-col items-center justify-center p-4 text-center hover:shadow-md transition-shadow"
                >
                  {inst.logoUrl ? (
                    <img
                      src={inst.logoUrl}
                      alt={inst.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <>
                      <Building2 className="h-7 w-7 text-brand-primary mb-1.5 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700 leading-tight line-clamp-2">
                        {inst.name}
                      </span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Services */}
        {cms.services.length > 0 && (
          <section id="services" className="scroll-mt-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <h2 className="text-3xl font-bold text-brand-navy text-center mb-8">Our Services</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {cms.services.map((service) => (
                <div
                  key={service.id}
                  className="bg-brand-surface rounded-xl border border-slate-200 p-5 shadow-sm hover:border-brand-primary transition-colors"
                >
                  <CheckCircle2 className="h-6 w-6 text-brand-primary mb-3" />
                  <h3 className="text-lg font-semibold mb-1">{service.title}</h3>
                  <p className="text-sm text-slate-600">{service.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 7. From Idea to Doorstep */}
        <section id="from-idea-to-doorstep" className="scroll-mt-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h2 className="text-3xl font-bold text-brand-navy text-center mb-8">
            From Idea to Doorstep
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: "1", icon: Package, title: "Find the right tools", desc: "Browse verified components or calculate your build list live." },
              { step: "2", icon: ShoppingBag, title: "Order in a few steps", desc: "Add items to cart, share delivery details, and confirm." },
              { step: "3", icon: CreditCard, title: "Pay your way", desc: "Choose eSewa, Khalti, Mobile Banking, Bank Transfer, or COD." },
            ].map((s) => (
              <div key={s.step} className="bg-brand-surface rounded-xl border border-slate-200 p-6 text-center shadow-sm">
                <span className="inline-flex h-10 w-10 rounded-full bg-brand-primary/10 text-brand-primary font-bold items-center justify-center mb-3">
                  {s.step}
                </span>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer
        contacts={cms.contacts}
        policies={cms.policies}
        socialIcons={cms.socialIcons}
      />
    </div>
  );
}
