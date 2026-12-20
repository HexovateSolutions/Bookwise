import test from "node:test";
import assert from "node:assert/strict";
import { canManageBooking, canRescheduleBooking, canTransitionBooking, fromZonedDateTime, getAvailableSlots, isWithinCancellationWindow, overlaps } from "../src/lib/scheduling.ts";

const weekday = 1; // 2026-06-08 is Monday
const monday = "2026-06-08";
const now = new Date("2026-06-07T18:00:00.000Z");
const rule = { weekday, startMin: 9 * 60, endMin: 17 * 60, stylistId: "stylist-a", services: ["service-a"] };

function slots(overrides: Partial<Parameters<typeof getAvailableSlots>[0]> = {}) {
  return getAvailableSlots({ localDate: monday, timezone: "America/Los_Angeles", serviceId: "service-a", durationMinutes: 45, intervalMinutes: 15, leadMinutes: 0, now, rules: [rule], bookings: [], timeOff: [], ...overrides });
}

test("uses half-open intervals so adjacent appointments do not overlap", () => {
  assert.equal(overlaps({ start: 9, end: 10 }, { start: 10, end: 11 }), false);
  assert.equal(overlaps({ start: 9, end: 10 }, { start: 9.5, end: 11 }), true);
});

test("only offers starts where the whole service fits in the shift", () => {
  const result = slots();
  assert.equal(result[0].start.toISOString(), "2026-06-08T16:00:00.000Z");
  assert.equal(result.at(-1)?.start.toISOString(), "2026-06-08T23:15:00.000Z");
  assert.ok(result.every((slot) => slot.end.getTime() - slot.start.getTime() === 45 * 60_000));
});

test("removes overlaps but keeps a slot that starts when another booking ends", () => {
  const result = slots({ bookings: [{ stylistId: "stylist-a", start: new Date("2026-06-08T16:00:00Z"), end: new Date("2026-06-08T16:45:00Z"), status: "CONFIRMED" }] });
  assert.ok(!result.some((slot) => slot.start.toISOString() === "2026-06-08T16:00:00.000Z"));
  assert.ok(result.some((slot) => slot.start.toISOString() === "2026-06-08T16:45:00.000Z"));
});

test("ignores cancelled appointments and blocks pending appointments", () => {
  const booking = { stylistId: "stylist-a", start: new Date("2026-06-08T16:00:00Z"), end: new Date("2026-06-08T16:45:00Z") };
  assert.ok(slots({ bookings: [{ ...booking, status: "CANCELLED" }] }).some((slot) => slot.start.getTime() === booking.start.getTime()));
  assert.ok(!slots({ bookings: [{ ...booking, status: "PENDING" }] }).some((slot) => slot.start.getTime() === booking.start.getTime()));
});

test("applies breaks, stylist time off and salon-wide time off", () => {
  const withBreak = slots({ rules: [{ ...rule, breakStartMin: 10 * 60, breakEndMin: 11 * 60 }] });
  assert.ok(!withBreak.some((slot) => slot.start.toISOString() === "2026-06-08T17:00:00.000Z"));
  const withTimeOff = slots({ timeOff: [{ stylistId: "stylist-a", start: new Date("2026-06-08T17:00:00Z"), end: new Date("2026-06-08T18:00:00Z") }] });
  assert.ok(!withTimeOff.some((slot) => slot.start.toISOString() === "2026-06-08T17:00:00.000Z"));
  const salonOff = slots({ timeOff: [{ stylistId: null, start: new Date("2026-06-08T07:00:00Z"), end: new Date("2026-06-09T07:00:00Z") }] });
  assert.equal(salonOff.length, 0);
});

test("uses the salon wall clock across daylight-saving changes", () => {
  assert.equal(fromZonedDateTime("2026-06-08", 9 * 60, "America/Los_Angeles").toISOString(), "2026-06-08T16:00:00.000Z");
  assert.equal(fromZonedDateTime("2026-01-05", 9 * 60, "America/Los_Angeles").toISOString(), "2026-01-05T17:00:00.000Z");
  assert.throws(() => fromZonedDateTime("2026-03-08", 2 * 60 + 30, "America/Los_Angeles"), /does not exist/);
  assert.throws(() => fromZonedDateTime("2026-02-30", 9 * 60, "America/Los_Angeles"), /Invalid calendar date/);
});

test("applies lead time, advance window and service/stylist eligibility", () => {
  assert.ok(slots({ leadMinutes: 22 * 60 }).every((slot) => slot.start.getTime() >= now.getTime() + 22 * 60 * 60_000));
  assert.equal(slots({ windowDays: 1 }).length > 0, true);
  assert.equal(slots({ windowDays: 0 }).length, 0);
  assert.equal(slots({ requestedStylistId: "stylist-b" }).length, 0);
  assert.equal(slots({ rules: [{ ...rule, services: ["other-service"] }] }).length, 0);
});

test("enforces role ownership and booking lifecycle transitions", () => {
  const booking = { customerId: "customer-a", stylistId: "stylist-a" };
  assert.equal(canManageBooking({ id: "customer-a", role: "CUSTOMER" }, booking), true);
  assert.equal(canManageBooking({ id: "customer-b", role: "CUSTOMER" }, booking), false);
  assert.equal(canManageBooking({ id: "stylist-a", role: "STYLIST" }, booking), true);
  assert.equal(canManageBooking({ id: "stylist-b", role: "STYLIST" }, booking), false);
  assert.equal(canManageBooking({ id: "admin-a", role: "ADMIN" }, booking), true);
  assert.equal(canTransitionBooking("PENDING", "CONFIRMED", "ADMIN"), true);
  assert.equal(canTransitionBooking("COMPLETED", "CONFIRMED", "ADMIN"), false);
  assert.equal(canTransitionBooking("CONFIRMED", "COMPLETED", "STYLIST"), true);
  assert.equal(canTransitionBooking("PENDING", "CONFIRMED", "STYLIST"), false);
  assert.equal(canTransitionBooking("CONFIRMED", "NO_SHOW", "STYLIST"), false);
  assert.equal(canTransitionBooking("CONFIRMED", "CANCELLED", "STYLIST"), false);
  assert.equal(canTransitionBooking("PENDING", "CANCELLED", "CUSTOMER"), true);
  assert.equal(canTransitionBooking("CONFIRMED", "CANCELLED", "CUSTOMER"), true);
  assert.equal(canTransitionBooking("CANCELLED", "CANCELLED", "CUSTOMER"), false);
  assert.equal(canTransitionBooking("PENDING", "CONFIRMED", "CUSTOMER"), false);
});

test("enforces the cancellation cutoff and reschedule eligibility", () => {
  const now = new Date("2026-06-07T18:00:00.000Z");
  const cutoff = new Date(now.getTime() + 24 * 3_600_000);
  assert.equal(isWithinCancellationWindow(cutoff, now, 24), false);
  assert.equal(isWithinCancellationWindow(new Date(cutoff.getTime() - 1), now, 24), true);
  assert.equal(isWithinCancellationWindow(new Date(now.getTime() - 1), now, 24), true);
  assert.equal(canRescheduleBooking("PENDING", cutoff, "CUSTOMER", now), true);
  assert.equal(canRescheduleBooking("CONFIRMED", cutoff, "ADMIN", now), true);
  assert.equal(canRescheduleBooking("CONFIRMED", cutoff, "STYLIST", now), false);
  assert.equal(canRescheduleBooking("CANCELLED", cutoff, "CUSTOMER", now), false);
  assert.equal(canRescheduleBooking("COMPLETED", cutoff, "ADMIN", now), false);
  assert.equal(canRescheduleBooking("CONFIRMED", now, "CUSTOMER", now), false);
});
