"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Mail, MapPin, Menu, Phone, ShoppingCart, User, X } from "lucide-react";
import { getSessionUser, type SessionUser } from "@/lib/auth-client";

const NAV_LINKS = [
  { label: "Home", href: "/#home" },
  { label: "Parts for your project", href: "/#store" },
  { label: "Robotics kits", href: "/#store" },
  { label: "Shop project", href: "/#store" },
  { label: "Schools & Institutes", href: "/#schools-institutes" },
  { label: "Others", href: "/#services" },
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
      {/* Top contact bar */}
      <div className="bg-[#1b367d] text-white text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <a
              href="mailto:info@robotechstore.com"
              className="inline-flex items-center gap-1.5 hover:text-slate-200 transition-colors truncate"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">info@robotechstore.com</span>
            </a>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-white/95 whitespace-nowrap">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>Koteshwor, Kathmandu Nepal</span>
            </span>
          </div>
          <a
            href="tel:9823728849"
            className="inline-flex items-center gap-1.5 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">HAVE ANY QUESTIONS?</span>
            <span>9823728849</span>
          </a>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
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
              key={link.label}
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
              key={link.label}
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
