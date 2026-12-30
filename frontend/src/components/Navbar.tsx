"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, ShoppingCart, User, X } from "lucide-react";
import { getSessionUser, type SessionUser } from "@/lib/auth-client";

const NAV_LINKS = [
  { label: "Home", href: "/#home" },
  { label: "Shop Components", href: "/#store" },
  { label: "Trusted Schools", href: "/#schools-institutes" },
  { label: "Services", href: "/#services" },
];

export function Navbar({
  cartCount = 0,
}: {
  onSearch?: (value: string) => void;
  cartCount?: number;
}) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setUser(getSessionUser());
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-brand-surface/95 backdrop-blur border-b border-slate-200">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Far left: Logo */}
        <Link href="/#home" className="flex items-center gap-2 shrink-0">
          <img
            src="/robotech-logo.png"
            alt="Robotech-Store"
            className="h-9 w-9 object-contain shrink-0"
          />
          <div className="leading-tight">
            <span className="font-heading font-bold text-lg text-brand-navy block whitespace-nowrap">
              Robotech-Store
            </span>
            <span className="text-[10px] text-slate-500 block -mt-1 whitespace-nowrap">
              By Robotech Nepal
            </span>
          </div>
        </Link>

        {/* Centered navigation links (Desktop) */}
        <nav className="hidden lg:flex flex-1 items-center justify-center gap-6 xl:gap-8 text-sm font-medium text-slate-600">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="hover:text-brand-primary transition-colors whitespace-nowrap"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Far right: Cart, Login / User + Mobile Menu Toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <Link
            href="/dashboard/carts"
            className="relative p-2 rounded-xl border border-slate-200 hover:border-brand-primary text-slate-700 hover:text-brand-primary transition-colors"
            aria-label="Shopping cart"
          >
            <ShoppingCart className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-brand-amber text-brand-navy text-[10px] font-bold h-5 w-5 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <Link
              href={user.role === "ADMIN" ? "/admin" : "/dashboard"}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-navy text-white text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">{user.fullName.split(" ")[0]}</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-brand-primary text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
            >
              Login
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:border-brand-primary hover:text-brand-primary transition-colors"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-brand-surface px-4 py-3 space-y-1 shadow-md">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-brand-primary transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
