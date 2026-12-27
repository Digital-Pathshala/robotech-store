import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

export const metadata: Metadata = {
  title: "Robotech Store | Robotics Kits, Components & STEM Supplies",
  description:
    "B2B and student robotics store by Robotech Nepal — Arduino kits, sensors, electronics components, bulk school pricing, and project guidance.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-brand-bg text-brand-navy">
        <ToastProvider durationMs={3000}>{children}</ToastProvider>
      </body>
    </html>
  );
}
