import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { RequireRole } from "@/components/RequireRole";

const CUSTOMER_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Browse Components", href: "/dashboard/products" },
  {
    label: "My orders",
    children: [
      { label: "All orders", href: "/dashboard/orders" },
      { label: "Order detail", href: "/dashboard/orders?view=detail" },
    ],
  },
  { label: "Carts", href: "/dashboard/carts" },
  { label: "Service inquiries", href: "/dashboard/inquiries" },
  { label: "Profile", href: "/dashboard/profile" },
];

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allowedRole="CUSTOMER">
      <DashboardShell roleLabel="Customer" navItems={CUSTOMER_NAV}>
        {children}
      </DashboardShell>
    </RequireRole>
  );
}
