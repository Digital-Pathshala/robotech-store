"use client";

import { useEffect, useState } from "react";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { getSessionUser, type SessionUser } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { useToast } from "@/components/Toast";

export interface SavedAddress {
  label: string;
  address: string;
}

const MAX_ADDRESSES = 3;

interface ProfileResponse {
  user: SessionUser & {
    phone?: string | null;
    address?: string | null;
    savedAddresses?: SavedAddress[];
    school?: string | null;
    _count?: { orders: number; inquiries: number; payments: number };
  };
}

export default function CustomerProfilePage() {
  const { showToast } = useToast();
  const [profile, setProfile] = useState<ProfileResponse["user"] | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [label, setLabel] = useState("Home");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const local = getSessionUser();
    if (local) setProfile(local);
    apiFetch<ProfileResponse>("/auth/me")
      .then((res) => {
        setProfile(res.user);
        setSavedAddresses(res.user.savedAddresses ?? []);
      })
      .catch(() => {});
  }, []);

  const persistAddresses = async (nextList: SavedAddress[], successMessage: string) => {
    setSaving(true);
    try {
      const res = await apiFetch<{ savedAddresses: SavedAddress[] }>("/auth/me/addresses", {
        method: "PATCH",
        body: JSON.stringify({ addresses: nextList }),
      });
      setSavedAddresses(res.savedAddresses);
      showToast({
        type: "success",
        title: "Addresses Updated",
        message: successMessage,
      });
      return true;
    } catch (err) {
      showToast({
        type: "error",
        title: "Could Not Save Address",
        message: (err as Error).message,
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savedAddresses.length >= MAX_ADDRESSES) {
      showToast({
        type: "error",
        title: "Limit Reached",
        message: `You can save up to ${MAX_ADDRESSES} delivery addresses.`,
      });
      return;
    }
    const cleanLabel = label.trim() || `Address ${savedAddresses.length + 1}`;
    const cleanAddress = address.trim();
    if (cleanAddress.length < 3) {
      showToast({
        type: "error",
        title: "Address Too Short",
        message: "Please enter a complete delivery address.",
      });
      return;
    }
    const ok = await persistAddresses(
      [...savedAddresses, { label: cleanLabel, address: cleanAddress }],
      `"${cleanLabel}" delivery address saved.`
    );
    if (ok) {
      setAddress("");
      setLabel(savedAddresses.length === 0 ? "School / Lab" : "Office");
    }
  };

  const handleRemoveAddress = async (idx: number) => {
    const removed = savedAddresses[idx];
    const next = savedAddresses.filter((_, i) => i !== idx);
    await persistAddresses(next, `"${removed.label}" address removed.`);
  };

  return (
    <div className="space-y-6 page-enter">
      <h1 className="text-3xl font-bold text-brand-navy tracking-tight">Profile Details</h1>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-6 space-y-3 text-sm shadow-sm">
          <h2 className="text-base font-bold text-brand-navy border-b border-slate-100 pb-2">
            Account Information
          </h2>
          <div className="flex justify-between">
            <span className="text-slate-500">Name</span>
            <span className="font-semibold text-brand-navy">{profile?.fullName ?? "Not signed in"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Email</span>
            <span className="font-semibold text-brand-navy">{profile?.email ?? "-"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Phone</span>
            <span className="font-semibold text-brand-navy">{profile?.phone ?? "-"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">School</span>
            <span className="font-semibold text-brand-navy">{profile?.school ?? "-"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Role</span>
            <span className="rt-badge-solid">{profile?.role ?? "-"}</span>
          </div>
          {profile?._count && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-brand-bg">
                <p className="text-lg font-bold text-brand-navy">{profile._count.orders}</p>
                <p className="text-xs text-slate-500">Orders</p>
              </div>
              <div className="p-2.5 rounded-lg bg-brand-bg">
                <p className="text-lg font-bold text-brand-navy">{profile._count.inquiries}</p>
                <p className="text-xs text-slate-500">Inquiries</p>
              </div>
              <div className="p-2.5 rounded-lg bg-brand-bg">
                <p className="text-lg font-bold text-brand-navy">{profile._count.payments}</p>
                <p className="text-xs text-slate-500">Payments</p>
              </div>
            </div>
          )}
        </div>

        {/* Saved Delivery Addresses (up to 3) */}
        <div className="bg-brand-surface rounded-xl border border-slate-200 p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-brand-primary" />
              <h2 className="text-base font-bold text-brand-navy">Saved Delivery Addresses</h2>
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {savedAddresses.length} / {MAX_ADDRESSES}
            </span>
          </div>

          <p className="text-xs text-slate-500">
            Save up to 3 delivery addresses for fast checkout. You can also enter a new address anytime when placing an order.
          </p>

          {savedAddresses.length > 0 ? (
            <div className="space-y-2.5">
              {savedAddresses.map((item, idx) => (
                <div
                  key={`${item.label}-${idx}`}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-brand-bg"
                >
                  <div className="min-w-0">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-brand-primary text-[11px] font-semibold mb-1">
                      {item.label}
                    </span>
                    <p className="text-sm font-medium text-brand-navy break-words">{item.address}</p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleRemoveAddress(idx)}
                    aria-label={`Remove ${item.label}`}
                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 shrink-0 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3 text-center border border-dashed border-slate-200 rounded-xl">
              No saved delivery addresses yet.
            </p>
          )}

          {savedAddresses.length < MAX_ADDRESSES && (
            <form onSubmit={(e) => void handleAddAddress(e)} className="space-y-3 pt-2 border-t border-slate-100">
              <div className="grid sm:grid-cols-3 gap-2.5 text-sm">
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Label (e.g. Home)"
                  className="rt-input"
                  maxLength={40}
                />
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Full delivery address"
                  className="rt-input sm:col-span-2"
                  maxLength={300}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-primary text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save Address"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
