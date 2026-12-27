"use client";

import type { DateMode } from "@/lib/date-utils";

export function DateModeSelector({
  value,
  onChange,
}: {
  value: DateMode;
  onChange: (mode: DateMode) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as DateMode)}
      aria-label="Date format"
      className="rt-input text-sm font-medium bg-white"
    >
      <option value="NP">Nepali date</option>
      <option value="EN">English date</option>
    </select>
  );
}
