import NepaliDate from "nepali-date-converter";

export type DateMode = "NP" | "EN";

export function formatDisplayDate(value: string | Date | null | undefined, mode: DateMode = "NP"): string {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";

  if (mode === "EN") {
    return date.toLocaleDateString("en-CA"); // YYYY-MM-DD
  }

  try {
    const bs = new NepaliDate(date);
    return `${bs.format("YYYY-MM-DD")} BS`;
  } catch {
    return date.toLocaleDateString("en-CA");
  }
}

export function formatDisplayDateTime(value: string | Date | null | undefined, mode: DateMode = "NP"): string {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${formatDisplayDate(date, mode)} ${time}`;
}

export function matchesDateFilter(
  value: string | Date | null | undefined,
  filterDate: string
): boolean {
  if (!filterDate) return true;
  if (!value) return false;
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === filterDate;
}

export function inferUnit(type?: string | null): string {
  if (type === "KIT") return "Kit";
  if (type === "PROJECT") return "Project";
  return "Piece";
}
