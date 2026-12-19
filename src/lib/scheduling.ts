export type TimeInterval = { start: number; end: number };

export type AvailabilityRule = {
  weekday: number;
  startMin: number;
  endMin: number;
  breakStartMin?: number | null;
  breakEndMin?: number | null;
  stylistId: string;
  services: string[];
  active?: boolean;
};

export type BusyInterval = { start: Date; end: Date; status?: string };

export type AvailabilityInput = {
  localDate: string;
  timezone: string;
  serviceId: string;
  durationMinutes: number;
  bufferMinutes?: number;
  intervalMinutes?: number;
  leadMinutes?: number;
  windowDays?: number;
  now?: Date;
  rules: AvailabilityRule[];
  bookings: Array<BusyInterval & { stylistId: string | null }>;
  timeOff: Array<BusyInterval & { stylistId: string | null }>;
  requestedStylistId?: string;
};

export type AvailableSlot = { start: Date; end: Date; stylistId: string };

export function overlaps(a: TimeInterval, b: TimeInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function isValidInterval(start: number, end: number): boolean {
  return Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end <= 1440 && start < end;
}

function zonedParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

export function localDateKey(date: Date, timezone: string): string {
  const p = zonedParts(date, timezone);
  return `${p.year}-${p.month}-${p.day}`;
}

export function localMinutes(date: Date, timezone: string): number {
  const p = zonedParts(date, timezone);
  return Number(p.hour) * 60 + Number(p.minute);
}

/** Convert a salon wall-clock time to UTC, including DST offset changes. */
export function fromZonedDateTime(localDate: string, minuteOfDay: number, timezone: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate) || minuteOfDay < 0 || minuteOfDay > 1440) {
    throw new RangeError("Invalid local date or time");
  }
  const [year, month, day] = localDate.split("-").map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month - 1 || calendarDate.getUTCDate() !== day) throw new RangeError("Invalid calendar date");
  const target = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  const targetDate = new Date(target).toISOString().slice(0, 10);
  let guess = target;
  for (let i = 0; i < 4; i++) {
    const p = zonedParts(new Date(guess), timezone);
    const seen = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
    const delta = target - seen;
    if (delta === 0) return new Date(guess);
    guess += delta;
  }
  const resolved = new Date(guess);
  if (localDateKey(resolved, timezone) !== targetDate || localMinutes(resolved, timezone) !== minuteOfDay % 1440) {
    throw new RangeError("That local time does not exist because clocks change");
  }
  return resolved;
}

function dayOfWeek(localDate: string): number {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function getAvailableSlots(input: AvailabilityInput): AvailableSlot[] {
  const { localDate, timezone, serviceId, durationMinutes } = input;
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) throw new RangeError("Duration must be positive");
  const interval = input.intervalMinutes ?? 15;
  const buffer = input.bufferMinutes ?? 0;
  if (!Number.isInteger(interval) || interval <= 0 || buffer < 0) throw new RangeError("Invalid slot settings");
  const today = localDateKey(input.now ?? new Date(), timezone);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const dateMs = Date.parse(`${localDate}T00:00:00Z`);
  if (!Number.isFinite(dateMs) || !/^\d{4}-\d\d-\d\d$/.test(localDate)) throw new RangeError("Invalid booking date");
  if (dateMs < todayMs || (input.windowDays != null && (dateMs - todayMs) / 86_400_000 > input.windowDays)) return [];
  const weekday = dayOfWeek(localDate);
  const leadCutoff = (input.now ?? new Date()).getTime() + (input.leadMinutes ?? 0) * 60_000;
  const slots: AvailableSlot[] = [];
  const rules = input.rules.filter((rule) => rule.active !== false && rule.weekday === weekday && rule.services.includes(serviceId) && (!input.requestedStylistId || rule.stylistId === input.requestedStylistId));
  for (const rule of rules) {
    if (!isValidInterval(rule.startMin, rule.endMin)) continue;
    for (let minute = rule.startMin; minute + durationMinutes <= rule.endMin; minute += interval) {
      const endMinute = minute + durationMinutes;
      if (rule.breakStartMin != null && rule.breakEndMin != null && overlaps({ start: minute, end: endMinute }, { start: rule.breakStartMin, end: rule.breakEndMin })) continue;
      const start = fromZonedDateTime(localDate, minute, timezone);
      const end = fromZonedDateTime(localDate, endMinute, timezone);
      if (start.getTime() < leadCutoff) continue;
      const candidate = { start: start.getTime(), end: end.getTime() + buffer * 60_000 };
      const hasConflict = input.bookings.some((booking) => booking.stylistId === rule.stylistId && ["PENDING", "CONFIRMED"].includes(booking.status ?? "CONFIRMED") && overlaps(candidate, { start: booking.start.getTime(), end: booking.end.getTime() }));
      const off = input.timeOff.some((period) => (period.stylistId == null || period.stylistId === rule.stylistId) && overlaps(candidate, { start: period.start.getTime(), end: period.end.getTime() }));
      if (!hasConflict && !off) slots.push({ start, end, stylistId: rule.stylistId });
    }
  }
  return slots.sort((a, b) => a.start.getTime() - b.start.getTime() || a.stylistId.localeCompare(b.stylistId));
}

export function canTransitionBooking(from: string, to: string, actorRole: string): boolean {
  const transitions: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["COMPLETED", "CANCELLED", "NO_SHOW"],
    COMPLETED: [], CANCELLED: [], NO_SHOW: [],
  };
  if (!transitions[from]?.includes(to)) return false;
  if (actorRole === "ADMIN") return true;
  if (actorRole === "CUSTOMER") return to === "CANCELLED";
  return actorRole === "STYLIST" && ["CONFIRMED", "COMPLETED", "NO_SHOW"].includes(to);
}

export function isWithinCancellationWindow(startsAt: Date, now: Date, cancellationHours: number): boolean {
  return startsAt.getTime() - now.getTime() < cancellationHours * 3_600_000;
}

export function canRescheduleBooking(status: string, startsAt: Date, actorRole: string, now: Date): boolean {
  return actorRole !== "STYLIST" && ["PENDING", "CONFIRMED"].includes(status) && startsAt.getTime() > now.getTime();
}

export function canManageBooking(actor: { id: string; role: string }, booking: { customerId: string; stylistId: string | null }): boolean {
  return actor.role === "ADMIN" || (actor.role === "CUSTOMER" && actor.id === booking.customerId) || (actor.role === "STYLIST" && actor.id === booking.stylistId);
}
