"use client";

import { useEffect, useState } from "react";
import { ChevronDown, User } from "lucide-react";
import { getSessionUser, type SessionUser } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { formatRs } from "@/lib/catalog-data";
import { formatDisplayDate, type DateMode } from "@/lib/date-utils";
import { DateModeSelector } from "@/components/DateModeSelector";
import { openPrintableProfilePdf } from "@/lib/invoice-export";

interface ProfileResponse {
  user: SessionUser & {
    phone?: string | null;
    address?: string | null;
    school?: string | null;
    avatarUrl?: string | null;
    createdAt?: string;
    totalCarts?: number;
    totalPayments?: number;
    savedAddresses?: { label: string; address: string }[];
    _count?: { orders: number; inquiries: number; payments: number };
  };
}

export default function CustomerProfilePage() {
  const [profile, setProfile] = useState<ProfileResponse["user"] | null>(null);
  const [dateMode, setDateMode] = useState<DateMode>("NP");
  const [downloadOpen, setDownloadOpen] = useState(false);

  useEffect(() => {
    const local = getSessionUser();
    if (local) setProfile(local);
    apiFetch<ProfileResponse>("/auth/me")
      .then((res) => setProfile(res.user))
      .catch(() => {});
  }, []);

  const displayAddress =
    profile?.savedAddresses && profile.savedAddresses.length > 0
      ? profile.savedAddresses.map((a) => a.address).join(", ")
      : profile?.address && !profile.address.startsWith("[")
        ? profile.address
        : "-";

  const totalOrders = profile?._count?.orders ?? 0;
  const totalCarts = profile?.totalCarts ?? 0;
  const totalInquiries = profile?._count?.inquiries ?? 0;
  const totalPayments = profile?.totalPayments ?? 0;
  const joinDate = formatDisplayDate(profile?.createdAt, dateMode);

  return (
    <div className="space-y-6 w-full page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold text-brand-navy">Profile details</h1>
        <div className="flex items-center gap-2">
          <DateModeSelector value={dateMode} onChange={setDateMode} />
          <div className="relative">
            <button
              type="button"
              onClick={() => setDownloadOpen((v) => !v)}
              className="rt-btn-primary text-sm"
            >
              Download profile
              <ChevronDown className="h-4 w-4" />
            </button>
            {downloadOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl border border-slate-200 shadow-lg z-20 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setDownloadOpen(false);
                    openPrintableProfilePdf({
                      fullName: profile?.fullName || "Customer",
                      email: profile?.email || "-",
                      address: displayAddress,
                      phone: profile?.phone,
                      school: profile?.school,
                      totalOrders,
                      totalCarts,
                      totalInquiries,
                      totalPayments,
                      joinDate,
                    });
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-50 font-medium"
                >
                  Download as PDF
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl">
        {/* Full-width banner */}
        <div className="h-44 w-full bg-gradient-to-r from-brand-navy via-brand-primary to-blue-400 relative">
          <div className="absolute left-1/2 -bottom-14 -translate-x-1/2">
            <div className="h-28 w-28 rounded-full bg-white p-1 shadow-md border border-slate-200 flex items-center justify-center overflow-hidden">
              {profile?.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.fullName || "Avatar"}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                <div className="h-full w-full rounded-full bg-slate-100 flex items-center justify-center">
                  <User className="h-12 w-12 text-slate-500" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Centered details */}
        <div className="pt-20 pb-10 px-6 max-w-xl mx-auto space-y-3 text-sm text-center">
          <div className="pb-3 border-b border-slate-100">
            <p className="text-2xl font-bold text-brand-navy">{profile?.fullName ?? "-"}</p>
            <p className="text-slate-600 mt-0.5">{profile?.email ?? "-"}</p>
          </div>

          <div className="divide-y divide-slate-100 text-left">
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Address</span>
              <span className="font-semibold text-brand-navy text-right">{displayAddress}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Phone number</span>
              <span className="font-semibold text-brand-navy text-right">{profile?.phone || "-"}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">School</span>
              <span className="font-semibold text-brand-navy text-right">{profile?.school || "-"}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Total orders</span>
              <span className="font-semibold text-brand-navy text-right">{totalOrders}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Total carts</span>
              <span className="font-semibold text-brand-navy text-right">{totalCarts}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Total service inquiries</span>
              <span className="font-semibold text-brand-navy text-right">{totalInquiries}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Total payments</span>
              <span className="font-semibold text-brand-navy text-right">{formatRs(totalPayments)}</span>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <span className="text-slate-500">Join date</span>
              <span className="font-semibold text-brand-navy text-right">{joinDate}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
