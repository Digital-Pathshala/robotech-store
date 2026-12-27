"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search, ShoppingCart, User } from "lucide-react";
import { getSessionUser, type SessionUser } from "@/lib/auth-client";

export function Navbar({
  onSearch,
  cartCount = 0,
}: {
  onSearch?: (value: string) => void;
  cartCount?: number;
}) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setUser(getSessionUser());
  }, []);

  const handleSearch = (value: string) => {
    setQuery(value);
    onSearch?.(value);
  };

  return (
    <header className="sticky top-0 z-40 bg-brand-surface/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img
            src="/robotech-logo.png"
            alt="Robotech-Store"
            className="h-9 w-9 object-contain shrink-0"
          />
          <div className="leading-tight">
            <span className="font-heading font-bold text-lg text-brand-navy block">
              Robotech-Store
            </span>
            <span className="text-[10px] text-slate-500 block -mt-1">By Robotech Nepal</span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600">
          <Link href="/" className="hover:text-brand-primary transition-colors">Home</Link>
          <Link href="#calculator" className="hover:text-brand-primary transition-colors">Parts for your project</Link>
          <Link href="#store" className="hover:text-brand-primary transition-colors">Robotics kits</Link>
          <Link href="#projects" className="hover:text-brand-primary transition-colors">Shop project</Link>
          <Link href="#institutes" className="hover:text-brand-primary transition-colors">Schools & Institutes</Link>
          <Link href="#services" className="hover:text-brand-primary transition-colors">Others</Link>
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center bg-slate-100 rounded-xl px-3 py-1.5 border border-slate-200">
            <Search className="h-4 w-4 text-slate-400 mr-2" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search products..."
              className="bg-transparent text-sm outline-none w-36 lg:w-44"
            />
          </div>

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
        </div>
      </div>
    </header>
  );
}
