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
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer, type FooterContact, type FooterPolicy, type FooterSocial } from "@/components/Footer";
import { PartsCalculator } from "@/components/PartsCalculator";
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
    });
  }, []);

  const heroTitle =
    cms.basicContent?.find((b) => b.key === "hero_title")?.value ||
    "Build Faster With Verified Robotics Kits & Components";
  const heroSubtitle =
    cms.basicContent?.find((b) => b.key === "hero_subtitle")?.value ||
    "Everything schools, colleges, and makers need—sensors, Arduino boards, complete project kits, bulk campus pricing, and teacher guidance.";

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

  const componentItems = products
    .filter((p) => p.type === "COMPONENT")
    .map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      discountPercent: Number(p.discountPercent),
    }));

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar onSearch={setSearchQuery} />

      <main className="flex-1">
        {/* Hero CTAs */}
        <section className="bg-brand-navy text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-amber/20 text-brand-amber text-xs font-semibold mb-4">
                <Sparkles className="h-3.5 w-3.5" />
                Official B2B & Student Robotics Store
              </span>
              <h1 className="text-4xl sm:text-5xl font-bold leading-tight mb-4">
                {heroTitle}
              </h1>
              <p className="text-slate-300 text-base sm:text-lg mb-8">
                {heroSubtitle}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="#store"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-primary text-white font-semibold hover:bg-blue-700 transition-colors"
                >
                  Shop the Store <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 text-white font-semibold hover:bg-white/20 transition-colors"
                >
                  Create Student / School Account
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Active Products", value: String(products.length) },
                { label: "Categories", value: String(categories.length) },
                { label: "Partner Institutes", value: String(cms.institutes.length) },
                { label: "Payment Modes", value: "eSewa / Khalti / COD" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white/5 border border-white/10 rounded-xl p-5 backdrop-blur-sm"
                >
                  <p className="text-2xl font-bold text-brand-amber">{stat.value}</p>
                  <p className="text-xs text-slate-300 mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Our Services (hidden automatically when empty) */}
        {cms.services.length > 0 && (
          <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="mb-8">
              <h2 className="text-3xl font-bold text-brand-navy">Our Services</h2>
              <p className="text-slate-600 text-sm mt-1">
                More than a store—complete robotics and STEM enablement for campuses.
              </p>
            </div>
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

        {/* Shop by Category (hidden automatically when empty) */}
        {categories.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <h2 className="text-3xl font-bold text-brand-navy mb-6">Shop by Category</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.slug);
                    document.getElementById("store")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`text-left rounded-xl border p-4 transition-colors ${
                    activeCategory === cat.slug
                      ? "border-brand-primary bg-blue-50"
                      : "border-slate-200 bg-brand-surface hover:border-brand-primary"
                  }`}
                >
                  <Layers className="h-5 w-5 text-brand-primary mb-2" />
                  <h3 className="font-semibold text-sm text-brand-navy">{cat.name}</h3>
                  {cat.description && (
                    <p className="text-xs text-slate-500 mt-1">{cat.description}</p>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Shop the Store (hidden automatically when empty) */}
        {products.length > 0 && (
          <section id="store" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-3xl font-bold text-brand-navy">Shop the Store</h2>
                <p className="text-sm text-slate-600">
                  Components and kits with transparent discounts.
                </p>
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
                      <div className="h-36 rounded-xl bg-slate-100 border border-slate-200 mb-4 flex items-center justify-center relative overflow-hidden">
                        {item.media?.[0]?.url ? (
                          <img
                            src={item.media[0].url}
                            alt={item.media[0].altText || item.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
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
                      <p className="text-xs font-medium text-brand-primary uppercase tracking-wide">
                        {item.category.name}
                      </p>
                      <h3 className="text-lg font-semibold text-brand-navy mt-0.5 hover:text-brand-primary transition-colors">
                        {item.name}
                      </h3>
                      {item.shortDescription && (
                        <p className="text-sm text-slate-600 mt-1 line-clamp-2">{item.shortDescription}</p>
                      )}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-lg font-bold text-brand-navy">
                          {formatRs(discountedPrice(price, discountPercent))}
                        </span>
                        {discountPercent > 0 && (
                          <span className="ml-2 text-xs text-slate-400 line-through">
                            {formatRs(price)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <Link
                          href={`/products/${item.slug}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          disabled={addingId === item.id || item.stockQuantity <= 0}
                          onClick={() => void handleAddToCart(item.id, item.name)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 ${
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
                              <Plus className="h-3.5 w-3.5" /> Add
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 text-center">
              <Link
                href="/dashboard/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-brand-primary text-brand-primary font-semibold hover:bg-blue-50"
              >
                View More Products <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        )}

        {/* Live Parts Calculator (hidden automatically when no components) */}
        <PartsCalculator items={componentItems} />

        {/* School & Project Benefits */}
        <section id="projects" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="bg-brand-surface rounded-xl border border-slate-200 p-8">
            <h2 className="text-3xl font-bold text-brand-navy mb-2">
              Project Lists & School Supply Benefits
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Built for classrooms, STEM clubs, and B2B institutional procurement.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { icon: ShoppingBag, title: "Bulk Pricing", desc: "Tiered discounts for labs and student batches." },
                { icon: BookOpen, title: "Teacher Guide", desc: "Structured wiring diagrams & session plans." },
                { icon: FileText, title: "VAT Invoice", desc: "Downloadable PDF and Excel invoices." },
                { icon: Truck, title: "Delivery to Campus", desc: "Reliable dispatch across Nepal." },
              ].map((b) => (
                <div key={b.title} className="p-4 rounded-xl bg-brand-bg border border-slate-200">
                  <b.icon className="h-6 w-6 text-brand-primary mb-2" />
                  <h3 className="font-semibold text-base">{b.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* From Idea to Doorstep */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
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

        {/* Trusted Institutes (100% dynamic — hidden automatically when empty) */}
        {cms.institutes.length > 0 && (
          <section id="institutes" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <h2 className="text-2xl font-bold text-brand-navy text-center mb-6">
              Trusted Institutes
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {cms.institutes.map((inst) => (
                <div
                  key={inst.id}
                  className="flex items-center justify-center gap-2 p-4 rounded-xl bg-brand-surface border border-slate-200 text-sm font-medium text-slate-700 text-center"
                >
                  {inst.logoUrl ? (
                    <img src={inst.logoUrl} alt={inst.name} className="h-5 w-5 object-contain shrink-0" />
                  ) : (
                    <Building2 className="h-4 w-4 text-brand-primary shrink-0" />
                  )}
                  <span>{inst.name}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer
        contacts={cms.contacts}
        policies={cms.policies}
        socialIcons={cms.socialIcons}
      />
    </div>
  );
}
