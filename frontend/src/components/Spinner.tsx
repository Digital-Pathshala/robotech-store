"use client";

export function Spinner({
  size = "sm",
  className = "",
}: {
  size?: "sm" | "lg";
  className?: string;
}) {
  const dims = size === "lg" ? "h-7 w-7 border-2" : "h-4 w-4 border-2";

  return (
    <span
      role="status"
      aria-label="Loading"
      className={`inline-block rounded-full border-[#E5E7EB] border-t-[#4B5563] animate-spin shrink-0 ${dims} ${className}`}
    />
  );
}

export function CenteredSpinner({ className = "py-12" }: { className?: string }) {
  return (
    <div className={`w-full flex items-center justify-center ${className}`}>
      <Spinner size="lg" />
    </div>
  );
}
