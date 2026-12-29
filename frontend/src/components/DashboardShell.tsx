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
import { PageCard } from "@/components/PageCard";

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
      if (item.children) initial[item.label] = false;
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
    <div className="panel-theme min-h-screen bg-[#E2E4E8] flex">
      {sidebarOpen && (
        <aside className="w-64 shrink-0 bg-white border-r border-[#9CA3AF] hidden md:flex flex-col sticky top-0 h-screen self-start">
          <div className="h-16 px-4 border-b border-slate-200 flex items-center gap-3 shrink-0">
            <img
              src="/robotech-logo.png"
              alt="Robotech-Store"
              className="h-10 w-10 object-contain shrink-0"
            />
            <div className="leading-tight min-w-0">
              <span className="font-bold text-base text-black block truncate">
                Robotech-Store
              </span>
              <span className="text-xs text-slate-500 block">{roleLabel}</span>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              if (item.children?.length) {
                const isOpen = openGroups[item.label] ?? false;
                const hasActiveChild = item.children.some((child) => {
                  const childPath = child.href.split("?")[0];
                  return (
                    pathname === child.href ||
                    (pathname === childPath && !child.href.includes("?"))
                  );
                });
                const parentActive = !isOpen && hasActiveChild;
                return (
                  <div key={item.label} className="space-y-0.5 pt-1">
                    <button
                      type="button"
                      onClick={() => toggleGroup(item.label)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[15px] ${
                        parentActive
                          ? "rt-nav-active bg-[#4B5563] text-white font-bold"
                          : "font-medium text-black hover:bg-[#F1F5F9]"
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${
                          parentActive ? "text-white" : "text-black"
                        } ${isOpen ? "rotate-0" : "-rotate-90"}`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pl-3 space-y-1">
                        {item.children.map((child) => {
                          const childPath = child.href.split("?")[0];
                          const active =
                            pathname === child.href ||
                            (pathname === childPath && !child.href.includes("?"));
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              prefetch
                              className={`block px-3.5 py-2 rounded-lg text-[14px] active:scale-[0.98] ${
                                active
                                  ? "rt-nav-active bg-[#4B5563] text-white font-bold"
                                  : "text-black hover:bg-[#F1F5F9] font-normal"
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
                  className={`block px-3.5 py-2.5 rounded-lg text-[15px] active:scale-[0.98] ${
                    active
                      ? "rt-nav-active bg-[#4B5563] text-white font-bold"
                      : "text-black hover:bg-[#F1F5F9] font-medium"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200 space-y-2">
            <div className="flex items-center gap-3 px-2 py-1.5">
              <span className="h-9 w-9 rounded-full bg-slate-100 border border-slate-200 text-black flex items-center justify-center shrink-0">
                <User className="h-5 w-5" />
              </span>
              <div className="min-w-0 leading-tight">
                <p className="text-sm font-semibold text-black truncate">
                  {user?.fullName ?? "Account"}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {user?.email ?? ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-black hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </aside>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#9CA3AF] px-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-2 rounded-lg text-black hover:bg-slate-100"
            aria-label="Toggle sidebar"
          >
            <PanelLeft className="h-5 w-5" />
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-black hover:text-brand-primary"
          >
            <ExternalLink className="h-4 w-4" />
            View my site
          </Link>
        </header>

        <main className="flex-1 p-5 w-full flex flex-col page-enter">
          {pathname === "/admin" || pathname === "/dashboard" ? (
            children
          ) : (
            <PageCard>{children}</PageCard>
          )}
        </main>

        <footer className="py-4 text-center text-sm text-black mt-auto bg-transparent">
          <div className="inline-flex items-center justify-center gap-2">
            <img
              src="/logo-robotech.webp"
              alt="Robotech mascot"
              className="h-[28px] w-auto object-contain shrink-0"
            />
            <span>Powered By RobotechLearningCenterNepal</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
