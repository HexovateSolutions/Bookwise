import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { fromZonedDateTime, getAvailableSlots, localDateKey } from "@/lib/scheduling";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";

export const bookingInput = z.object({ serviceId: z.string().min(1), start: z.string().datetime(), stylistId: z.string().min(1).optional(), note: z.string().trim().max(500).optional() });

export async function createBookingForCustomer(input: z.infer<typeof bookingInput>, customerId: string, actorId: string, options?: { walkIn?: boolean }) {
  try {
    const { serviceId, start: startISO, stylistId, note } = input;
    const start = new Date(startISO);
    const [service, settings, customer] = await Promise.all([
      prisma.service.findFirst({ where: { id: serviceId, active: true } }),
      prisma.salonSettings.findUnique({ where: { id: 1 } }),
      prisma.user.findFirst({ where: { id: customerId, role: "CUSTOMER", active: true }, select: { id: true } }),
    ]);
    if (!customer) return jsonError("Choose an active customer.", 404, "CUSTOMER_NOT_FOUND");
    if (!service) return jsonError("That service is not available.", 404, "SERVICE_NOT_FOUND");
    const timezone = settings?.timezone ?? "America/Los_Angeles";
    const localDate = localDateKey(start, timezone);
    const dayStart = fromZonedDateTime(localDate, 0, timezone);
    const dayEnd = fromZonedDateTime(localDate, 1440, timezone);
    const [hours, bookings, timeOff] = await Promise.all([
      prisma.workingHour.findMany({ where: { active: true, weekday: new Date(`${localDate}T00:00:00Z`).getUTCDay(), ...(stylistId ? { stylistId } : {}), stylist: { role: "STYLIST", active: true, services: { some: { serviceId } } } } }),
      prisma.appointment.findMany({ where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart }, status: { in: ["PENDING", "CONFIRMED"] } }, select: { stylistId: true, startsAt: true, endsAt: true, status: true } }),
      prisma.timeOff.findMany({ where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } }, select: { stylistId: true, startsAt: true, endsAt: true } }),
    ]);
    const slots = getAvailableSlots({ localDate, timezone, serviceId, durationMinutes: service.durationMinutes, bufferMinutes: settings?.bufferMinutes ?? 0, intervalMinutes: settings?.slotIntervalMinutes ?? 15, leadMinutes: options?.walkIn ? 0 : settings?.bookingLeadMinutes ?? 60, windowDays: settings?.bookingWindowDays ?? 60, now: new Date(), requestedStylistId: stylistId, rules: hours.map(h => ({ weekday: h.weekday, startMin: h.startMin, endMin: h.endMin, breakStartMin: h.breakStartMin, breakEndMin: h.breakEndMin, stylistId: h.stylistId, services: [serviceId] })), bookings: bookings.map(b => ({ stylistId: b.stylistId, start: b.startsAt, end: b.endsAt, status: b.status })), timeOff: timeOff.map(b => ({ stylistId: b.stylistId, start: b.startsAt, end: b.endsAt })) });
    const selected = slots.find(slot => slot.start.getTime() === start.getTime());
    if (!selected) return jsonError("That time has just become unavailable. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    const status = settings?.manualApproval ? "PENDING" : "CONFIRMED";
    const reference = `BW-${new Date().getFullYear()}-${randomInt(100000, 999999)}`;
    const appointment = await prisma.$transaction(async tx => {
      const created = await tx.appointment.create({ data: { reference, customerId, stylistId: selected.stylistId, serviceId, startsAt: selected.start, endsAt: selected.end, status, quotedPrice: service.price, paymentStatus: "PAYMENT_DUE_AT_SALON", customerNote: note || null }, include: { service: true, stylist: { select: { name: true } } } });
      await tx.auditLog.create({ data: { actorId, action: "BOOKING_CREATED", entity: "Appointment", entityId: created.id, details: { reference: created.reference, status } } });
      return created;
    }, { isolationLevel: "Serializable" });
    return jsonOk({ appointment }, 201);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && ["P2004", "P2034"].includes(String(error.code))) return jsonError("That time was booked a moment ago. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    if (error instanceof Error && error.message.includes("23P01")) return jsonError("That time was booked a moment ago. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    return jsonError(safeMessage(error), 500, "BOOKING_CREATE_ERROR");
  }
}
