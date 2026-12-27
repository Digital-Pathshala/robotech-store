import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { RequireRole } from "@/components/RequireRole";

const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin" },
  {
    label: "User management",
    children: [
      { label: "All customers", href: "/admin/users" },
      { label: "Add customers", href: "/admin/users/add" },
    ],
  },
  {
    label: "Order management",
    children: [{ label: "All orders", href: "/admin/orders" }],
  },
  {
    label: "Catalog",
    children: [
      { label: "All products/components", href: "/admin/catalog/components" },
      { label: "Kits and Projects", href: "/admin/catalog/kits" },
      { label: "Categories", href: "/admin/catalog/categories" },
    ],
  },
  {
    label: "Content management",
    children: [
      { label: "CMS Overview", href: "/admin/cms" },
      { label: "Contact information", href: "/admin/cms/contact" },
      { label: "Social icon", href: "/admin/cms/social" },
      { label: "Basic content", href: "/admin/cms/basic" },
      { label: "Payment QR", href: "/admin/cms/payment-qr" },
      { label: "Support policy", href: "/admin/cms/support-policy" },
      { label: "Trusted institutes", href: "/admin/cms/trusted-institutes" },
    ],
  },
  { label: "Service Inquiries", href: "/admin/inquiries" },
  { label: "Trash", href: "/admin/trash" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole allowedRole="ADMIN">
      <DashboardShell roleLabel="Admin" navItems={ADMIN_NAV}>
        {children}
      </DashboardShell>
    </RequireRole>
  );
}
