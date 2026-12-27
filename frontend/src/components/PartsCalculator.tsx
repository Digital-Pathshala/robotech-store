"use client";

import { useState } from "react";
import { Calculator, Minus, Plus } from "lucide-react";
import { discountedPrice, formatRs } from "@/lib/catalog-data";

export interface CalculatorProduct {
  id: string;
  name: string;
  price: number;
  discountPercent: number;
}

export function PartsCalculator({ items }: { items: CalculatorProduct[] }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  if (items.length === 0) return null;

  const adjust = (id: string, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] ?? 0) + delta),
    }));
  };

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * (quantities[item.id] ?? 0),
    0
  );
  const netTotal = items.reduce(
    (sum, item) =>
      sum + discountedPrice(item.price, item.discountPercent) * (quantities[item.id] ?? 0),
    0
  );
  const discountSaved = subtotal - netTotal;

  return (
    <section id="calculator" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-brand-surface rounded-xl border border-slate-200 shadow-sm overflow-hidden grid lg:grid-cols-3">
        <div className="p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-1">
            <Calculator className="h-5 w-5 text-brand-primary" />
            <h2 className="text-2xl font-bold text-brand-navy">
              Live Parts Cost Calculator
            </h2>
          </div>
          <p className="text-sm text-slate-600 mb-5">
            Select components and quantities to see your total output calculation live.
          </p>

          <div className="space-y-3">
            {items.map((item) => {
              const qty = quantities[item.id] ?? 0;
              const unitNet = discountedPrice(item.price, item.discountPercent);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 p-3 rounded-xl border border-slate-200 bg-brand-bg"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-brand-navy truncate">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatRs(unitNet)}
                      {item.discountPercent > 0 && (
                        <span className="ml-2 text-brand-amber font-semibold">
                          -{item.discountPercent}%
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => adjust(item.id, -1)}
                      className="h-8 w-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-50"
                      aria-label={`Decrease ${item.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-semibold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => adjust(item.id, 1)}
                      className="h-8 w-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center hover:bg-slate-50"
                      aria-label={`Increase ${item.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-brand-navy text-white p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">Live Summary</p>
            <h3 className="text-xl font-bold mb-6">Estimated Build Total</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>Subtotal</span>
                <span>{formatRs(subtotal)}</span>
              </div>
              <div className="flex justify-between text-brand-amber">
                <span>Discount Saved</span>
                <span>-{formatRs(discountSaved)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Delivery Charges</span>
                <span>Rs. 0</span>
              </div>
              <div className="border-t border-slate-700 pt-3 flex justify-between text-lg font-bold">
                <span>Grand Total</span>
                <span>{formatRs(netTotal)}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-6">
            Login or register to add custom bundles directly to your cart and download VAT invoices.
          </p>
        </div>
      </div>
    </section>
  );
}
