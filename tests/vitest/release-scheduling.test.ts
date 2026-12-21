import { describe, expect, it } from "vitest";
import {
  canManageBooking, canRescheduleBooking, canTransitionBooking,
  fromZonedDateTime, getAvailableSlots, isWithinCancellationWindow,
} from "../../src/lib/scheduling";

describe("release scheduling rules", () => {
  const now = new Date("2026-01-05T08:00:00Z");
  const input = {
    localDate: "2026-01-05", timezone: "UTC", serviceId: "cut",
    durationMinutes: 60, intervalMinutes: 30, now,
    rules: [{ weekday: 1, startMin: 540, endMin: 720, stylistId: "s", services: ["cut"] }],
    bookings: [], timeOff: [],
  };
  it("excludes overlapping active bookings and restores cancelled slots", () => {
    const booking = { stylistId: "s", start: new Date("2026-01-05T09:30:00Z"), end: new Date("2026-01-05T10:30:00Z") };
    const slots = getAvailableSlots({ ...input, bookings: [{ ...booking, status: "CONFIRMED" }] });
    expect(slots.map(s => s.start.toISOString())).toEqual(["2026-01-05T10:30:00.000Z", "2026-01-05T11:00:00.000Z"]);
    expect(getAvailableSlots({ ...input, bookings: [{ ...booking, status: "CANCELLED" }] })).toHaveLength(5);
  });
  it("respects lead time, time off and stylist selection", () => {
    expect(getAvailableSlots({ ...input, leadMinutes: 120 })).toHaveLength(3);
    expect(getAvailableSlots({ ...input, requestedStylistId: "other" })).toHaveLength(0);
    expect(getAvailableSlots({ ...input, timeOff: [{ stylistId: null, start: new Date("2026-01-05T09:00:00Z"), end: new Date("2026-01-05T12:00:00Z") }] })).toHaveLength(0);
  });
  it("handles timezone offset changes and rejects invalid calendar dates", () => {
    expect(fromZonedDateTime("2026-03-08", 540, "America/New_York").toISOString()).toBe("2026-03-08T13:00:00.000Z");
    expect(() => fromZonedDateTime("2026-02-31", 540, "UTC")).toThrow();
  });
  it("enforces ownership, transitions and cancellation cutoff", () => {
    const booking = { customerId: "c", stylistId: "s" };
    expect(canManageBooking({ id: "other", role: "CUSTOMER" }, booking)).toBe(false);
    expect(canManageBooking({ id: "s", role: "STYLIST" }, booking)).toBe(true);
    expect(canTransitionBooking("CONFIRMED", "COMPLETED", "CUSTOMER")).toBe(false);
    expect(canRescheduleBooking("CONFIRMED", new Date("2026-01-06T08:00:00Z"), "STYLIST", now)).toBe(false);
    expect(isWithinCancellationWindow(new Date("2026-01-06T07:59:00Z"), now, 24)).toBe(true);
    expect(isWithinCancellationWindow(new Date("2026-01-06T08:00:00Z"), now, 24)).toBe(false);
  });
});
