"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  ExternalLink,
  LogOut,
  PanelLeft,
  User,
} from "lucide-react";
import { clearSession, getSessionUser, type SessionUser } from "@/lib/auth-client";

export interface NavItem {
  label: string;
  href?: string;
  children?: { label: string; href: string }[];
}

export function DashboardShell({
  roleLabel,
  navItems,
  children,
}: {
  roleLabel: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const item of navItems) {
      if (item.children) initial[item.label] = true;
    }
    return initial;
  });

  useEffect(() => {
    setUser(getSessionUser());
  }, []);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const handleSignOut = () => {
    clearSession();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {sidebarOpen && (
        <aside className="w-60 shrink-0 bg-white border-r border-slate-200 hidden md:flex flex-col sticky top-0 h-screen">
          <div className="h-14 px-4 border-b border-slate-200 flex items-center gap-2.5">
            <img
              src="/robotech-logo.png"
              alt="Robotech-Store"
              className="h-9 w-9 object-contain shrink-0"
            />
            <div className="leading-tight min-w-0">
              <span className="font-bold text-sm text-brand-navy block truncate">
                Robotech-Store
              </span>
              <span className="text-[11px] text-slate-500 block">{roleLabel}</span>
            </div>
          </div>

          <nav className="flex-1 p-2.5 space-y-0.5 overflow-y-auto">
            {navItems.map((item) => {
              if (item.children?.length) {
                const isOpen = openGroups[item.label] ?? true;
                const hasActiveChild = item.children.some(
                  (c) =>
                    pathname === c.href ||
                    (c.href !== "/admin" && c.href !== "/dashboard" && pathname.startsWith(c.href))
                );
                return (
                  <div key={item.label} className="space-y-0.5 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleGroup(item.label)}
                      className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[13px] font-medium ${
                        hasActiveChild
                          ? "text-brand-navy"
                          : "text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                          isOpen ? "rotate-0" : "-rotate-90"
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pl-3 space-y-0.5">
                        {item.children.map((child) => {
                          const active = pathname === child.href;
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              prefetch
                              className={`block px-3 py-1.5 rounded-lg text-[13px] active:scale-[0.98] ${
                                active
                                  ? "bg-slate-100 text-brand-navy font-semibold"
                                  : "text-slate-600 hover:text-brand-navy hover:bg-slate-50"
                              }`}
                            >
                              {child.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const active = pathname === item.href;
              return (
                <Link
                  key={item.label}
                  href={item.href ?? "#"}
                  prefetch
                  className={`block px-3 py-1.5 rounded-lg text-[13px] font-medium active:scale-[0.98] ${
                    active
                      ? "bg-slate-100 text-brand-navy font-semibold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-brand-navy"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200 space-y-2">
            <div className="flex items-center gap-2.5 px-2 py-1">
              <span className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                <User className="h-4 w-4" />
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-xs font-semibold text-brand-navy truncate">
                  {user?.fullName ?? "Account"}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {user?.email ?? ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
            aria-label="Toggle sidebar"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-brand-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View my site
          </Link>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto page-enter">{children}</main>

        <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
          Powered By RobotechNepal
        </footer>
      </div>
    </div>
  );
}
