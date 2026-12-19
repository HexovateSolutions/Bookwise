type CalendarBooking = {
  reference: string;
  startsAt: string;
  endsAt: string;
  service: { name: string };
  stylist?: { name: string } | null;
};

function escapeIcalText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function icalTimestamp(value: string | Date): string {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function createAppointmentCalendarEvent(booking: CalendarBooking, location: string, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BookWise//Appointments//EN",
    "BEGIN:VEVENT",
    `UID:${booking.reference}@bookwise.local`,
    `DTSTAMP:${icalTimestamp(now)}`,
    `DTSTART:${icalTimestamp(booking.startsAt)}`,
    `DTEND:${icalTimestamp(booking.endsAt)}`,
    `SUMMARY:${escapeIcalText(`${booking.service.name} at BookWise Salon`)}`,
    `DESCRIPTION:${escapeIcalText(`Booking ${booking.reference} · ${booking.stylist?.name ?? "First available"}`)}`,
    `LOCATION:${escapeIcalText(location.trim() || "BookWise Salon")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.join("\r\n")}\r\n`;
}
