"use client";

export function PageCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white border border-[#9CA3AF] rounded-[8px] p-4 w-full flex-1 flex flex-col ${className}`}
    >
      {children}
    </div>
  );
}
