"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Eye,
  MessageSquare,
  Package,
  Pencil,
  ShoppingBag,
  Trash2,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { getSessionUser } from "@/lib/auth-client";
import { formatRs } from "@/lib/catalog-data";
import { formatDisplayDate, inferUnit } from "@/lib/date-utils";
import { Spinner } from "@/components/Spinner";
import { ConfirmDeleteModal } from "@/components/Modal";
import { useToast } from "@/components/Toast";

interface ProductRow {
  id: string;
  name: string;
  shortDescription?: string | null;
  price: string | number;
  discountPercent: string | number;
  stockQuantity: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category: { name: string };
  media?: { url: string; isPrimary?: boolean }[];
}

interface OrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  paymentMethod: string;
  status: string;
  grandTotal: string | number;
  createdAt: string;
  items: {
    productName: string;
    quantity: number;
    unitPrice: string | number;
    product?: { type?: string } | null;
  }[];
}

interface InquiryRow {
  id: string;
  contactName: string;
  serviceName: string;
  message: string;
  phone: string;
  status: string;
  createdAt: string;
}

interface SchoolRow {
  id: string;
  name: string;
  logoUrl?: string | null;
  websiteUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function AdminOverviewPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [adminName, setAdminName] = useState("Admin");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [schools, setSchools] = useState<SchoolRow[]>([]);

  const [chartMetric, setChartMetric] = useState<"all" | "products" | "orders" | "payments" | "inquiries" | "schools">("all");
  const [chartPeriod, setChartPeriod] = useState<"this_year" | "last_6">("this_year");
  const [activeTab, setActiveTab] = useState<"products" | "orders" | "inquiries" | "schools">("products");

  const [deleteTarget, setDeleteTarget] = useState<{ type: "product" | "school"; id: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const productsRef = useRef<HTMLElement>(null);
  const ordersRef = useRef<HTMLElement>(null);
  const inquiriesRef = useRef<HTMLElement>(null);
  const schoolsRef = useRef<HTMLElement>(null);

  const loadAll = () => {
    setLoading(true);
    Promise.all([
      apiFetch<{ products: ProductRow[] }>("/catalog/products?includeInactive=true"),
      apiFetch<{ orders: OrderRow[] }>("/commerce/orders"),
      apiFetch<{ inquiries: InquiryRow[] }>("/inquiries"),
      apiFetch<{ institutes: SchoolRow[] }>("/cms/overview"),
    ])
      .then(([prodRes, ordRes, inqRes, cmsRes]) => {
        setProducts(prodRes.products);
        setOrders(ordRes.orders);
        setInquiries(inqRes.inquiries);
        setSchools(cmsRes.institutes ?? []);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const local = getSessionUser();
    if (local?.fullName) setAdminName(local.fullName);
    loadAll();
  }, []);

  const totalPayments = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((sum, o) => sum + Number(o.grandTotal), 0),
    [orders]
  );

  const monthlyData = useMemo(() => {
    const countByMonth = (dates: string[]) => {
      const arr = new Array(12).fill(0) as number[];
      for (const d of dates) {
        const dt = new Date(d);
        if (!Number.isNaN(dt.getTime())) arr[dt.getMonth()] += 1;
      }
      return arr;
    };
    const p = countByMonth(products.map((x) => x.createdAt));
    const o = countByMonth(orders.map((x) => x.createdAt));
    const pay = countByMonth(orders.filter((x) => x.status !== "CANCELLED").map((x) => x.createdAt));
    const inq = countByMonth(inquiries.map((x) => x.createdAt));
    const s = countByMonth(schools.map((x) => x.createdAt));

    const indices = chartPeriod === "last_6" ? [6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    return indices.map((m) => ({
      label: MONTHS[m],
      products: p[m],
      orders: o[m],
      payments: pay[m],
      inquiries: inq[m],
      schools: s[m],
    }));
  }, [products, orders, inquiries, schools, chartPeriod]);

  const maxBar = useMemo(() => {
    let m = 1;
    for (const row of monthlyData) {
      if (chartMetric === "all" || chartMetric === "products") m = Math.max(m, row.products);
      if (chartMetric === "all" || chartMetric === "orders") m = Math.max(m, row.orders);
      if (chartMetric === "all" || chartMetric === "payments") m = Math.max(m, row.payments);
      if (chartMetric === "all" || chartMetric === "inquiries") m = Math.max(m, row.inquiries);
      if (chartMetric === "all" || chartMetric === "schools") m = Math.max(m, row.schools);
    }
    return m;
  }, [monthlyData, chartMetric]);

  const scrollToSection = (tab: typeof activeTab) => {
    setActiveTab(tab);
    const map = {
      products: productsRef,
      orders: ordersRef,
      inquiries: inquiriesRef,
      schools: schoolsRef,
    };
    map[tab].current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const endpoint =
        deleteTarget.type === "product"
          ? `/catalog/products/${deleteTarget.id}`
          : `/cms/trusted-institutes/${deleteTarget.id}`;
      await apiFetch(endpoint, { method: "DELETE" });
      showToast({ type: "success", title: "Deleted", message: `${deleteTarget.label} removed.` });
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      showToast({ type: "error", title: "Delete Failed", message: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    { label: "Total Products", value: products.length, icon: Package, tone: "bg-blue-50" },
    { label: "Total Orders", value: orders.length, icon: ShoppingBag, tone: "bg-emerald-50" },
    { label: "Total Payments", value: formatRs(totalPayments), icon: Wallet, tone: "bg-amber-50" },
    { label: "Total Inquiries", value: inquiries.length, icon: MessageSquare, tone: "bg-purple-50" },
    { label: "Total Schools", value: schools.length, icon: Building2, tone: "bg-sky-50" },
  ];

  const legend = [
    { key: "products", label: "Products", color: "bg-blue-500" },
    { key: "orders", label: "Orders", color: "bg-emerald-500" },
    { key: "payments", label: "Payments", color: "bg-amber-400" },
    { key: "inquiries", label: "Inquiries", color: "bg-purple-500" },
    { key: "schools", label: "Schools", color: "bg-sky-500" },
  ] as const;

  return (
    <div className="space-y-6 w-full page-enter">
      <h1 className="text-3xl font-bold tracking-tight">
        Hello {adminName}, Welcome to Admin dashboard
      </h1>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-sm px-4 py-2.5">
          {error}
        </div>
      )}

      {/* 5 Stat Cards (title and value only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="bg-white rounded-xl border border-[#9CA3AF] p-5 flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide truncate">{c.label}</p>
              <p className="text-2xl mt-1.5 leading-tight">
                {loading ? <Spinner size="sm" /> : c.value}
              </p>
            </div>
            <span className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${c.tone}`}>
              <c.icon className="h-4 w-4" />
            </span>
          </div>
        ))}
      </div>

      {/* Monthly Bar Chart */}
      <div className="bg-white rounded-xl border border-[#9CA3AF] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            {legend.map((l) => (
              <span key={l.key} className="inline-flex items-center gap-1.5">
                <span className={`h-3 w-3 rounded-sm ${l.color}`} />
                {l.label}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={chartMetric}
              onChange={(e) => setChartMetric(e.target.value as typeof chartMetric)}
              className="rt-input text-xs"
            >
              <option value="all">All Data</option>
              <option value="products">Products</option>
              <option value="orders">Orders</option>
              <option value="payments">Payments</option>
              <option value="inquiries">Inquiries</option>
              <option value="schools">Schools</option>
            </select>
            <select
              value={chartPeriod}
              onChange={(e) => setChartPeriod(e.target.value as typeof chartPeriod)}
              className="rt-input text-xs"
            >
              <option value="this_year">This Year (12 Months)</option>
              <option value="last_6">Last 6 Months</option>
            </select>
          </div>
        </div>

        <div className="h-52 flex items-end gap-2 sm:gap-3 pt-4 border-b border-slate-200 overflow-x-auto">
          {monthlyData.map((row) => (
            <div key={row.label} className="flex-1 min-w-[44px] flex flex-col items-center gap-2 h-full justify-end">
              <div className="flex items-end gap-0.5 h-40 w-full justify-center">
                {legend
                  .filter((l) => chartMetric === "all" || chartMetric === l.key)
                  .map((l) => {
                    const val = row[l.key];
                    const pct = Math.max(val > 0 ? 8 : 2, Math.round((val / maxBar) * 100));
                    return (
                      <div
                        key={l.key}
                        title={`${l.label}: ${val}`}
                        className={`w-2.5 sm:w-3 rounded-t ${l.color}`}
                        style={{ height: `${pct}%` }}
                      />
                    );
                  })}
              </div>
              <span className="text-xs pb-1">{row.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs that scroll to each table */}
      <div className="flex flex-wrap gap-2">
        {(["products", "orders", "inquiries", "schools"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => scrollToSection(tab)}
            className={`px-4 py-2 rounded-lg border text-sm capitalize ${
              activeTab === tab ? "bg-brand-gold border-black" : "bg-white border-slate-300"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* 1. Products Table */}
      <section ref={productsRef} className="space-y-2 scroll-mt-4">
        <h2 className="text-xl font-bold">Products</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[1250px]">
            <thead>
              <tr>
                <th className="w-14">S.N</th>
                <th>Name</th>
                <th>Image</th>
                <th>Description</th>
                <th>Price</th>
                <th>Discount</th>
                <th>Stock</th>
                <th>Category</th>
                <th>Status</th>
                <th>Created At</th>
                <th>Updated At</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={12} className="py-10 text-center"><Spinner size="lg" /></td></tr>
              ) : products.length > 0 ? products.map((p, idx) => {
                const img = p.media?.find((m) => m.isPrimary)?.url || p.media?.[0]?.url;
                return (
                  <tr key={p.id}>
                    <td>{idx + 1}</td>
                    <td>{p.name}</td>
                    <td>
                      {img ? (
                        <img src={img} alt={p.name} className="h-10 w-10 rounded object-cover border border-slate-200" />
                      ) : "-"}
                    </td>
                    <td className="max-w-[200px] truncate">{p.shortDescription || "-"}</td>
                    <td className="whitespace-nowrap">{formatRs(Number(p.price))}</td>
                    <td>{Number(p.discountPercent)}%</td>
                    <td>{p.stockQuantity}</td>
                    <td>{p.category.name}</td>
                    <td>
                      <span className={p.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                        {p.isActive ? "Active" : "Draft"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">{formatDisplayDate(p.createdAt, "NP")}</td>
                    <td className="whitespace-nowrap">{formatDisplayDate(p.updatedAt, "NP")}</td>
                    <td className="text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-4 whitespace-nowrap">
                        <button type="button" onClick={() => router.push("/admin/catalog/components")} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="View product">View</button>
                        <button type="button" onClick={() => router.push("/admin/catalog/components")} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="Edit product">Edit</button>
                        <button type="button" onClick={() => setDeleteTarget({ type: "product", id: p.id, label: p.name })} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="Delete product">Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={12} className="py-8 text-center text-sm">No products found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Orders Table */}
      <section ref={ordersRef} className="space-y-2 scroll-mt-4">
        <h2 className="text-xl font-bold">Orders</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[1200px]">
            <thead>
              <tr>
                <th className="w-14">S.N</th>
                <th>Order No</th>
                <th>Items</th>
                <th>Customer Name</th>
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
                <tr><td colSpan={12} className="py-10 text-center"><Spinner size="lg" /></td></tr>
              ) : orders.length > 0 ? orders.map((o, idx) => {
                const first = o.items[0];
                return (
                  <tr key={o.id}>
                    <td>{idx + 1}</td>
                    <td className="whitespace-nowrap">{o.orderNumber}</td>
                    <td className="max-w-[200px] truncate">{o.items.map((i) => i.productName).join(", ")}</td>
                    <td>{o.customerName}</td>
                    <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td>{inferUnit(first?.product?.type)}</td>
                    <td className="whitespace-nowrap">{first ? formatRs(Number(first.unitPrice)) : "-"}</td>
                    <td className="whitespace-nowrap">{formatRs(Number(o.grandTotal))}</td>
                    <td className="whitespace-nowrap">{o.paymentMethod}</td>
                    <td>
                      <span className={o.status === "CONFIRMED" || o.status === "DELIVERED" ? "rt-badge-solid" : "rt-badge-outline"}>
                        {o.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">{formatDisplayDate(o.createdAt, "NP")}</td>
                    <td className="text-center whitespace-nowrap">
                      <button type="button" onClick={() => router.push(`/admin/orders?id=${o.id}`)} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="View order">
                        View
                      </button>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={12} className="py-8 text-center text-sm">No orders found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Inquiries Table */}
      <section ref={inquiriesRef} className="space-y-2 scroll-mt-4">
        <h2 className="text-xl font-bold">Inquiries</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[980px]">
            <thead>
              <tr>
                <th className="w-14">S.N</th>
                <th>Customer Name</th>
                <th>Service Name</th>
                <th>Message</th>
                <th>Contact Number</th>
                <th>Inquiry Date</th>
                <th>Status</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center"><Spinner size="lg" /></td></tr>
              ) : inquiries.length > 0 ? inquiries.map((inq, idx) => (
                <tr key={inq.id}>
                  <td>{idx + 1}</td>
                  <td>{inq.contactName}</td>
                  <td>{inq.serviceName}</td>
                  <td className="max-w-[260px] truncate">{inq.message}</td>
                  <td className="whitespace-nowrap">{inq.phone}</td>
                  <td className="whitespace-nowrap">{formatDisplayDate(inq.createdAt, "NP")}</td>
                  <td>
                    <span className={inq.status === "RESOLVED" ? "rt-badge-solid" : "rt-badge-outline"}>
                      {inq.status}
                    </span>
                  </td>
                  <td className="text-center whitespace-nowrap">
                    <button type="button" onClick={() => router.push("/admin/inquiries")} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="View inquiry">
                      View
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={8} className="py-8 text-center text-sm">No inquiries found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Schools Table */}
      <section ref={schoolsRef} className="space-y-2 scroll-mt-4">
        <h2 className="text-xl font-bold">Schools</h2>
        <div className="rt-table-wrap">
          <table className="rt-table min-w-[920px]">
            <thead>
              <tr>
                <th className="w-14">S.N</th>
                <th>School Name</th>
                <th>Logo</th>
                <th>Website URL</th>
                <th>Status</th>
                <th>Created At</th>
                <th>Updated At</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center"><Spinner size="lg" /></td></tr>
              ) : schools.length > 0 ? schools.map((s, idx) => (
                <tr key={s.id}>
                  <td>{idx + 1}</td>
                  <td>{s.name}</td>
                  <td>
                    {s.logoUrl ? (
                      <img src={s.logoUrl} alt={s.name} className="h-9 w-9 rounded object-contain border border-slate-200" />
                    ) : "-"}
                  </td>
                  <td className="max-w-[200px] truncate">{s.websiteUrl || "-"}</td>
                  <td>
                    <span className={s.isActive ? "rt-badge-solid" : "rt-badge-outline"}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">{formatDisplayDate(s.createdAt, "NP")}</td>
                  <td className="whitespace-nowrap">{formatDisplayDate(s.updatedAt || s.createdAt, "NP")}</td>
                  <td className="text-center whitespace-nowrap">
                    <div className="inline-flex items-center justify-center gap-4 whitespace-nowrap">
                      <button type="button" onClick={() => router.push("/admin/cms/trusted-institutes")} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="View school">View</button>
                      <button type="button" onClick={() => setDeleteTarget({ type: "school", id: s.id, label: s.name })} className="rt-text-action cursor-pointer no-underline whitespace-nowrap" aria-label="Delete school">Delete</button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={8} className="py-8 text-center text-sm">No schools found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {deleteTarget && (
        <ConfirmDeleteModal
          label={deleteTarget.label}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
