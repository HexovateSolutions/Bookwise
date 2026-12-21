import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fromZonedDateTime, getAvailableSlots } from "@/lib/scheduling";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const serviceId = url.searchParams.get("serviceId") ?? "";
    const date = url.searchParams.get("date") ?? "";
    const requestedStylistId = url.searchParams.get("stylistId") || undefined;
    const session = await auth();
    const walkIn = url.searchParams.get("walkIn") === "1" && session?.user?.role === "ADMIN";
    if (!serviceId || !/^\d{4}-\d\d-\d\d$/.test(date)) return jsonError("Choose a service and a valid date.", 422, "VALIDATION_ERROR");
    const [service, settings] = await Promise.all([
      prisma.service.findUnique({ where: { id: serviceId, active: true }, select: { id: true, durationMinutes: true } }),
      prisma.salonSettings.findUnique({ where: { id: 1 } }),
    ]);
    if (!service) return jsonError("That service is not available.", 404, "SERVICE_NOT_FOUND");
    const timezone = settings?.timezone ?? "America/Los_Angeles";
    try { fromZonedDateTime(date, 0, timezone); }
    catch { return jsonError("Choose a valid calendar date.", 422, "VALIDATION_ERROR"); }
    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 48 * 60 * 60 * 1000);
    const [hours, stylists, appointments, timeOff] = await Promise.all([
      prisma.workingHour.findMany({ where: { active: true, ...(requestedStylistId ? { stylistId: requestedStylistId } : {}), stylist: { role: "STYLIST", active: true, services: { some: { serviceId } } } } }),
      prisma.user.findMany({ where: { role: "STYLIST", active: true, services: { some: { serviceId } }, ...(requestedStylistId ? { id: requestedStylistId } : {}) }, select: { id: true, name: true } }),
      prisma.appointment.findMany({ where: { startsAt: { lt: end }, endsAt: { gt: start }, status: { in: ["PENDING", "CONFIRMED"] } }, select: { stylistId: true, startsAt: true, endsAt: true, status: true } }),
      prisma.timeOff.findMany({ where: { startsAt: { lt: end }, endsAt: { gt: start } }, select: { stylistId: true, startsAt: true, endsAt: true } }),
    ]);
    const now = new Date();
    const slots = getAvailableSlots({ localDate: date, timezone, serviceId, durationMinutes: service.durationMinutes, bufferMinutes: settings?.bufferMinutes ?? 0, intervalMinutes: settings?.slotIntervalMinutes ?? 15, leadMinutes: walkIn ? 0 : settings?.bookingLeadMinutes ?? 60, windowDays: settings?.bookingWindowDays ?? 60, now, rules: hours.map((h) => ({ weekday: h.weekday, startMin: h.startMin, endMin: h.endMin, breakStartMin: h.breakStartMin, breakEndMin: h.breakEndMin, stylistId: h.stylistId, services: [serviceId] })), bookings: appointments.map((item) => ({ stylistId: item.stylistId, start: item.startsAt, end: item.endsAt, status: item.status })), timeOff: timeOff.map((item) => ({ stylistId: item.stylistId, start: item.startsAt, end: item.endsAt })) });
    const byTime = new Map<string, { start: string; end: string; availableStylists: { id: string; name: string }[] }>();
    for (const slot of slots) {
      const key = slot.start.toISOString();
      const row = byTime.get(key) ?? { start: key, end: slot.end.toISOString(), availableStylists: [] };
      const stylist = stylists.find((s) => s.id === slot.stylistId);
      if (stylist) row.availableStylists.push({ id: stylist.id, name: stylist.name });
      byTime.set(key, row);
    }
    return jsonOk({ date, timezone, slots: [...byTime.values()], preferredStylistId: requestedStylistId ?? null, customerCanBook: session?.user?.role === "CUSTOMER" });
  } catch (error) { return jsonError(safeMessage(error), 500, "AVAILABILITY_ERROR"); }
}
