"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  FolderKanban,
  Layers,
  MessageSquare,
  Package,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { getSessionUser } from "@/lib/auth-client";
import { formatRs } from "@/lib/catalog-data";

interface AdminStats {
  customers: number;
  customersThisWeek: number;
  orders: number;
  pendingOrders: number;
  confirmedOrders: number;
  pendingInquiries: number;
  totalInquiries: number;
  products: number;
  activeProducts: number;
  categories: number;
  institutes: number;
  paidPayments: number;
  revenue: number;
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    status: string;
    paymentMethod: string;
    grandTotal: string | number;
    createdAt: string;
  }[];
  recentInquiries: {
    id: string;
    contactName: string;
    serviceName: string;
    status: string;
    createdAt: string;
  }[];
  categoryBreakdown: { id: string; name: string; count: number }[];
  orderStatusCounts: { status: string; count: number }[];
  inquiryStatusCounts: { status: string; count: number }[];
  topCustomers: { id: string; name: string; school: string; orders: number }[];
  topProducts: { id: string; name: string; type: string; stock: number; price: number; orders: number }[];
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  chipClass,
  loading,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  chipClass: string;
  loading: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 truncate">
          {label}
        </p>
        <p className="text-2xl font-bold text-brand-navy mt-1 leading-tight">
          {loading ? <span className="inline-block h-7 w-14 rounded bg-slate-100 animate-pulse" /> : value}
        </p>
        <p className="text-xs text-slate-500 mt-1 truncate">{sub}</p>
      </div>
      <span className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${chipClass}`}>
        <Icon className="h-4 w-4" />
      </span>
    </div>
  );
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [adminName, setAdminName] = useState("Admin");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const local = getSessionUser();
    if (local?.fullName) setAdminName(local.fullName);

    apiFetch<AdminStats>("/admin/stats")
      .then((res) => setStats(res))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const maxCatCount = Math.max(1, ...(stats?.categoryBreakdown.map((c) => c.count) ?? [1]));
  const maxStock = Math.max(1, ...(stats?.topProducts.map((p) => p.stock) ?? [1]));
  const totalOrderStatuses = Math.max(1, ...(stats?.orderStatusCounts.map((s) => s.count) ?? [0]), stats?.orders ?? 1);
  const totalInqStatuses = Math.max(1, stats?.totalInquiries ?? 1);

  return (
    <div className="space-y-5 page-enter">
      {/* Greeting + CMS button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-navy tracking-tight">
          Hello {adminName}, Welcome to Admin dashboard.
        </h1>
        <Link
          href="/admin/cms"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-navy text-white text-xs font-semibold hover:bg-slate-800 active:scale-[0.98]"
        >
          <Layers className="h-3.5 w-3.5" /> CMS
        </Link>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs px-4 py-2.5">
          {error}
        </div>
      )}

      {/* Row 1: 4 Primary Store KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Customers"
          value={stats?.customers ?? 0}
          sub={`+${stats?.customersThisWeek ?? 0} this week`}
          icon={Users}
          chipClass="bg-blue-50 text-brand-primary"
          loading={loading}
        />
        <KpiCard
          label="Total Orders"
          value={stats?.orders ?? 0}
          sub={`${stats?.confirmedOrders ?? 0} confirmed`}
          icon={ShoppingBag}
          chipClass="bg-emerald-50 text-emerald-600"
          loading={loading}
        />
        <KpiCard
          label="Total Products"
          value={stats?.products ?? 0}
          sub={`${stats?.activeProducts ?? 0} active`}
          icon={Package}
          chipClass="bg-purple-50 text-purple-600"
          loading={loading}
        />
        <KpiCard
          label="Total Revenue"
          value={formatRs(stats?.revenue ?? 0)}
          sub={`${stats?.paidPayments ?? 0} paid`}
          icon={Wallet}
          chipClass="bg-amber-50 text-amber-600"
          loading={loading}
        />
      </div>

      {/* Row 2: 3 Secondary Store KPIs */}
      <div className="grid sm:grid-cols-3 gap-4">
        <KpiCard
          label="Categories"
          value={stats?.categories ?? 0}
          sub="Active store categories"
          icon={FolderKanban}
          chipClass="bg-sky-50 text-sky-600"
          loading={loading}
        />
        <KpiCard
          label="Pending Inquiries"
          value={stats?.pendingInquiries ?? 0}
          sub={`${stats?.totalInquiries ?? 0} total inquiries`}
          icon={MessageSquare}
          chipClass="bg-rose-50 text-rose-600"
          loading={loading}
        />
        <KpiCard
          label="Trusted Institutes"
          value={stats?.institutes ?? 0}
          sub="Partner institutions"
          icon={Building2}
          chipClass="bg-indigo-50 text-indigo-600"
          loading={loading}
        />
      </div>

      {/* Row 3: 2 Quick Summary Cards (Orders & Service Inquiries) */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Store Orders
              </p>
              <p className="text-3xl font-bold text-brand-navy mt-1">
                {loading ? "—" : stats?.orders ?? 0}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {stats?.pendingOrders ?? 0} pending order(s) waiting for confirmation.
              </p>
            </div>
            <span className="h-9 w-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 w-fit px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-brand-navy hover:bg-slate-50"
          >
            View details <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Service Inquiries
              </p>
              <p className="text-3xl font-bold text-brand-navy mt-1">
                {loading ? "—" : stats?.totalInquiries ?? 0}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {stats?.pendingInquiries ?? 0} open inquiry request(s) from customers.
              </p>
            </div>
            <span className="h-9 w-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <MessageSquare className="h-4 w-4" />
            </span>
          </div>
          <Link
            href="/admin/inquiries"
            className="inline-flex items-center gap-1.5 w-fit px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-brand-navy hover:bg-slate-50"
          >
            View details <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Row 4: Customer & School Ranking Table (Robotech Yellow Header) */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-brand-navy">Top Customers &amp; Schools</h2>
            <p className="text-xs text-slate-500">Ranked by total orders placed in Robotech Store</p>
          </div>
          <Link href="/admin/users" className="text-xs font-semibold text-brand-primary hover:underline">
            View all
          </Link>
        </div>

        <div className="rt-table-wrap">
          <table className="rt-table">
            <thead>
              <tr>
                <th className="w-16">S.N</th>
                <th className="w-24">RANK</th>
                <th>CUSTOMER / SCHOOL</th>
                <th className="w-32">ORDERS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="py-8 text-center text-sm text-slate-400">Loading...</td></tr>
              ) : stats && stats.topCustomers.length > 0 ? (
                stats.topCustomers.map((c, idx) => (
                  <tr key={c.id}>
                    <td className="font-medium">{idx + 1}</td>
                    <td className="font-bold text-brand-navy">#{idx + 1}</td>
                    <td>
                      <p className="font-semibold text-brand-navy">{c.name}</p>
                      <p className="text-xs text-slate-500">{c.school}</p>
                    </td>
                    <td className="font-bold text-brand-navy">{c.orders}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={4} className="py-8 text-center text-sm text-slate-400">No customers yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Row 5: Horizontal Bar Analytics */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-brand-navy">Products by Category</h2>
            <p className="text-xs text-slate-500">
              {stats?.categories ?? 0} categories · {stats?.products ?? 0} products
            </p>
          </div>
          <div className="space-y-3">
            {loading ? (
              <p className="text-xs text-slate-400 py-4">Loading...</p>
            ) : stats && stats.categoryBreakdown.length > 0 ? (
              stats.categoryBreakdown.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-brand-navy">
                    <span>{cat.name}</span>
                    <span>{cat.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all duration-300"
                      style={{ width: `${Math.round((cat.count / maxCatCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-4">No categories yet.</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-brand-navy">Top Inventory Stock</h2>
            <p className="text-xs text-slate-500">Active catalog stock levels</p>
          </div>
          <div className="space-y-3">
            {loading ? (
              <p className="text-xs text-slate-400 py-4">Loading...</p>
            ) : stats && stats.topProducts.length > 0 ? (
              stats.topProducts.map((p) => (
                <div key={p.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-brand-navy">
                    <span className="truncate pr-3">{p.name}</span>
                    <span className="shrink-0">{p.stock} in stock</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-primary transition-all duration-300"
                      style={{ width: `${Math.round((p.stock / maxStock) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-4">No products yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Row 6: Recent Orders & Recent Inquiries Feeds */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-brand-navy">Recent Orders</h2>
              <p className="text-xs text-slate-500">Latest customer purchases</p>
            </div>
            <Link href="/admin/orders" className="text-xs font-semibold text-brand-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="text-xs text-slate-400 py-4">Loading...</p>
            ) : stats && stats.recentOrders.length > 0 ? (
              stats.recentOrders.map((o) => (
                <div key={o.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-brand-primary shrink-0" />
                    <div className="min-w-0">
                      <p className="text-brand-navy truncate">
                        <strong>{o.customerName}</strong> placed {o.orderNumber}
                      </p>
                      <p className="text-slate-400">{new Date(o.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <span className="font-semibold text-brand-navy shrink-0">{formatRs(Number(o.grandTotal))}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-4">No orders yet.</p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-brand-navy">Recent Inquiries</h2>
              <p className="text-xs text-slate-500">Latest service requests</p>
            </div>
            <Link href="/admin/inquiries" className="text-xs font-semibold text-brand-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <p className="text-xs text-slate-400 py-4">Loading...</p>
            ) : stats && stats.recentInquiries.length > 0 ? (
              stats.recentInquiries.map((inq) => (
                <div key={inq.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-brand-navy truncate">
                        <strong>{inq.contactName}</strong> requested {inq.serviceName}
                      </p>
                      <p className="text-slate-400">{new Date(inq.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <span className="rt-badge-outline shrink-0">{inq.status}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-4">No service inquiries yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Row 7: Order & Inquiry Status Distribution */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div>
            <h2 className="text-base font-bold text-brand-navy">Order Status Distribution</h2>
            <p className="text-xs text-slate-500">Breakdown across {stats?.orders ?? 0} total orders</p>
          </div>
          {stats && stats.orderStatusCounts.length > 0 ? (
            <div className="space-y-2.5">
              {stats.orderStatusCounts.map((s) => (
                <div key={s.status} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-brand-navy">
                    <span>{s.status}</span>
                    <span>{s.count} ({Math.round((s.count / totalOrderStatuses) * 100)}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.round((s.count / totalOrderStatuses) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3">No order data yet.</p>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div>
            <h2 className="text-base font-bold text-brand-navy">Inquiry Status Distribution</h2>
            <p className="text-xs text-slate-500">Breakdown across {stats?.totalInquiries ?? 0} total inquiries</p>
          </div>
          {stats && stats.inquiryStatusCounts.length > 0 ? (
            <div className="space-y-2.5">
              {stats.inquiryStatusCounts.map((s) => (
                <div key={s.status} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-brand-navy">
                    <span>{s.status}</span>
                    <span>{s.count} ({Math.round((s.count / totalInqStatuses) * 100)}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-primary"
                      style={{ width: `${Math.round((s.count / totalInqStatuses) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3">No inquiry data yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
