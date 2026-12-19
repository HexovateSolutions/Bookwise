import test from "node:test";
import assert from "node:assert/strict";
import { createAppointmentCalendarEvent } from "../src/lib/calendar-event.ts";

const booking = {
  reference: "BW-TEST-123",
  startsAt: "2026-06-08T16:00:00.000Z",
  endsAt: "2026-06-08T16:45:00.000Z",
  service: { name: "Cut, color; style\\finish\n(second line)" },
  stylist: { name: "Ari" },
};

test("exports an ICS event using the configured salon location", () => {
  const result = createAppointmentCalendarEvent(booking, "42 Main St, Suite 3", new Date("2026-06-01T12:30:00.000Z"));
  assert.ok(result.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(result.includes("DTSTAMP:20260601T123000Z\r\n"));
  assert.ok(result.includes("DTSTART:20260608T160000Z\r\n"));
  assert.ok(result.includes("DTEND:20260608T164500Z\r\n"));
  assert.ok(result.includes("SUMMARY:Cut\\, color\\; style\\\\finish\\n(second line) at BookWise Salon\r\n"));
  assert.ok(result.includes("LOCATION:42 Main St\\, Suite 3\r\n"));
  assert.ok(result.endsWith("END:VCALENDAR\r\n"));
});

test("uses a safe location fallback when no salon address is configured", () => {
  const result = createAppointmentCalendarEvent(booking, "  ", new Date("2026-06-01T12:30:00.000Z"));
  assert.ok(result.includes("LOCATION:BookWise Salon\r\n"));
});
