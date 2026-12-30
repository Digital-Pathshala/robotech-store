"use client";

import { useState } from "react";
import Link from "next/link";
import { Globe, MessageCircle, X } from "lucide-react";

export interface FooterContact {
  id: string;
  email: string;
  phone: string;
  address: string;
  isActive: boolean;
}

export interface FooterPolicy {
  id: string;
  title: string;
  slug: string;
  status: string;
}

export interface FooterSocial {
  id: string;
  platformName: string;
  url: string;
  iconUrl?: string | null;
  isActive: boolean;
}

function PlatformIcon({ name }: { name: string }) {
  const key = name.trim().toLowerCase();
  if (key.includes("facebook") || key === "fb") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
      </svg>
    );
  }
  if (key.includes("instagram") || key === "ig") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (key.includes("youtube") || key === "yt") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42A2.5 2.5 0 0 0 2.42 7.19 26.2 26.2 0 0 0 2 12a26.2 26.2 0 0 0 .42 4.81 2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77A26.2 26.2 0 0 0 22 12a26.2 26.2 0 0 0-.42-4.81ZM10 15V9l5.2 3L10 15Z" />
      </svg>
    );
  }
  if (key.includes("linkedin")) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5S4.14 7.5 5.25 7.5 7.25 6.61 7.25 5.5 6.36 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.17 8.22 14.37 8.22 13.48 9.21 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45 13.42 11.78 14.03 11.09 15.07 11.09 16.41 11.09 17.06 12.11 17.06 13.61V19.5H20.44V13.02Z" />
      </svg>
    );
  }
  if (key.includes("tiktok")) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-1.82-2.47V9.78a5.68 5.68 0 1 0 4.91 5.62V9.02a7.33 7.33 0 0 0 4.3 1.38V7.31a4.28 4.28 0 0 1-3.24-1.49Z" />
      </svg>
    );
  }
  if (key.includes("twitter") || key === "x") {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
        <path d="M18.24 2.25h3.31l-7.23 8.26L22.83 21.75h-6.67l-5.22-6.83-5.97 6.83H1.66l7.73-8.84L1.23 2.25h6.84l4.72 6.24 5.45-6.24Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
      </svg>
    );
  }
  return <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />;
}

export function Footer({
  contacts = [],
  policies = [],
  socialIcons = [],
}: {
  contacts?: FooterContact[];
  policies?: FooterPolicy[];
  socialIcons?: FooterSocial[];
}) {
  const activeContacts = contacts.filter((c) => c.isActive);
  const publishedPolicies = policies.filter((p) => p.status === "PUBLISHED");
  const activeSocials = socialIcons.filter((s) => s.isActive);
  const primaryPhone = activeContacts[0]?.phone?.replace(/[^\d]/g, "");
  const [waBubbleOpen, setWaBubbleOpen] = useState(true);

  return (
    <>
      <footer className="bg-brand-navy text-slate-300 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <img
                src="/robotech-logo.png"
                alt="Robotech-Store"
                className="h-9 w-9 rounded-lg bg-white p-0.5 object-contain"
              />
              <span className="text-lg font-bold text-white">Robotech-Store</span>
            </div>
            <p className="text-sm text-slate-400">
              Dedicated robotics components, STEM kits, and B2B school supply portal powered by Robotech Nepal.
            </p>
            {activeSocials.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {activeSocials.map((s) => (
                  <a
                    key={s.id}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={s.platformName}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium text-slate-100 hover:bg-brand-primary transition-colors"
                  >
                    {s.iconUrl ? (
                      <img
                        src={s.iconUrl}
                        alt={s.platformName}
                        loading="lazy"
                        decoding="async"
                        className="h-4 w-4 rounded-sm object-contain"
                      />
                    ) : (
                      <PlatformIcon name={s.platformName} />
                    )}
                    <span>{s.platformName}</span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="text-white font-semibold mb-3">Store</h4>
            <ul className="space-y-2 text-sm">
              <li><Link href="/dashboard/products" className="hover:text-white">Browse Products</Link></li>
              <li><Link href="/#calculator" className="hover:text-white">Parts Calculator</Link></li>
              <li><Link href="/#projects" className="hover:text-white">Project Kits</Link></li>
              <li><Link href="/#institutes" className="hover:text-white">Schools & Institutes</Link></li>
            </ul>
          </div>

          {publishedPolicies.length > 0 && (
            <div id="policies">
              <h4 className="text-white font-semibold mb-3">Policies</h4>
              <ul className="space-y-2 text-sm">
                {publishedPolicies.map((policy) => (
                  <li key={policy.id}>
                    <Link href="/#policies" className="hover:text-white">
                      {policy.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeContacts.length > 0 && (
            <div>
              <h4 className="text-white font-semibold mb-3">Contact</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>{activeContacts[0].email}</li>
                <li>{activeContacts[0].phone}</li>
                <li>{activeContacts[0].address}</li>
              </ul>
            </div>
          )}
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-400">
          Powered By RobotechNepal &copy; {new Date().getFullYear()} Robotech-Store
        </div>
      </footer>

      {primaryPhone && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
          {waBubbleOpen && (
            <div className="relative w-72 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 pr-8 text-slate-800">
              <button
                type="button"
                onClick={() => setWaBubbleOpen(false)}
                aria-label="Close WhatsApp message"
                className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="text-sm leading-relaxed text-slate-700 mb-3">
                Interested in Robotics, Coding, AI, or STEM programs for your school or child? Chat with our team!
              </p>
              <a
                href={`https://wa.me/${primaryPhone}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 w-full px-3 py-2 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>Contact Admin: {activeContacts[0]?.phone}</span>
              </a>
              <span
                aria-hidden="true"
                className="absolute -bottom-2 right-4 h-4 w-4 rotate-45 bg-white border-r border-b border-slate-200"
              />
            </div>
          )}

          <a
            href={`https://wa.me/${primaryPhone}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat on WhatsApp"
            className="h-12 w-12 rounded-xl shadow-lg flex items-center justify-center transition-transform hover:scale-105 overflow-hidden"
          >
            <img
              src="/whatsapp-icon.png"
              alt="WhatsApp"
              className="h-full w-full object-contain"
            />
          </a>
        </div>
      )}
    </>
  );
}
