export type PublicHour = {
  weekday: number;
  startMin: number;
  endMin: number;
  active: boolean;
};

export type PublicStylist = {
  workingHours?: PublicHour[];
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function clockLabel(minutes: number): string {
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const hour12 = hour24 % 12 || 12;
  return `${hour12}${minute ? `:${String(minute).padStart(2, "0")}` : ""}${hour24 < 12 ? "am" : "pm"}`;
}

export function salonHoursSummary(stylists: PublicStylist[]): string[] {
  const byDay = new Map<number, { start: number; end: number }>();
  for (const stylist of stylists) {
    for (const hour of stylist.workingHours ?? []) {
      if (!hour.active || hour.weekday < 0 || hour.weekday > 6) continue;
      const current = byDay.get(hour.weekday);
      byDay.set(hour.weekday, {
        start: current ? Math.min(current.start, hour.startMin) : hour.startMin,
        end: current ? Math.max(current.end, hour.endMin) : hour.endMin,
      });
    }
  }
  return [...byDay.entries()]
    .sort(([left], [right]) => left - right)
    .map(([weekday, range]) => `${weekdays[weekday]} · ${clockLabel(range.start)}–${clockLabel(range.end)}`);
}

export function formatPublicPrice(value: number | string, currency: string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Price on request";
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return new Intl.NumberFormat("en", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);
  }
}

export function filterPublicCategory<T extends { category: string }>(items: T[], category: string): T[] {
  return category === "All services" ? items : items.filter((item) => item.category.toLowerCase() === category.toLowerCase());
}
