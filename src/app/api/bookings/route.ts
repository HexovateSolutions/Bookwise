import { randomInt } from "node:crypto";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fromZonedDateTime, getAvailableSlots, localDateKey } from "@/lib/scheduling";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";

const createSchema = z.object({ serviceId: z.string().min(1), start: z.string().datetime(), stylistId: z.string().optional(), note: z.string().trim().max(500).optional() });

export async function GET() {
  const session = await auth();
  if (!session?.user) return jsonError("Please sign in to view appointments.", 401, "UNAUTHENTICATED");
  try {
    const where = session.user.role === "ADMIN" ? {} : session.user.role === "STYLIST" ? { stylistId: session.user.id } : { customerId: session.user.id };
    const appointments = await prisma.appointment.findMany({ where, include: { service: true, customer: { select: { id: true, name: true, email: true, phone: true } }, stylist: { select: { id: true, name: true } } }, orderBy: { startsAt: "asc" }, take: 200 });
    return jsonOk({ appointments, serverNow: new Date().toISOString() });
  } catch (error) { return jsonError(safeMessage(error), 500, "BOOKING_LIST_ERROR"); }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "CUSTOMER") return jsonError("Sign in with a customer account to book an appointment.", 401, "CUSTOMER_LOGIN_REQUIRED");
  if (!(await checkRateLimit(`booking:${rateKey(session.user.id)}`, 12, 60 * 60)) || !(await checkRateLimit(`booking-ip:${rateKey(requestAddress(request))}`, 20, 60 * 60))) return jsonError("Too many booking attempts. Please wait before trying again.", 429, "RATE_LIMITED");
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Review the service, stylist and appointment time.", 422, "VALIDATION_ERROR");
  try {
    const { serviceId, start: startISO, stylistId, note } = parsed.data;
    const start = new Date(startISO);
    const [service, settings] = await Promise.all([prisma.service.findUnique({ where: { id: serviceId, active: true } }), prisma.salonSettings.findUnique({ where: { id: 1 } })]);
    if (!service) return jsonError("That service is not available.", 404, "SERVICE_NOT_FOUND");
    const timezone = settings?.timezone ?? "America/Los_Angeles";
    const localDate = localDateKey(start, timezone);
    const dayStart = fromZonedDateTime(localDate, 0, timezone);
    const dayEnd = fromZonedDateTime(localDate, 1440, timezone);
    const [hours, stylists, bookings, timeOff] = await Promise.all([
      prisma.workingHour.findMany({ where: { active: true, weekday: new Date(`${localDate}T00:00:00Z`).getUTCDay(), ...(stylistId ? { stylistId } : {}), stylist: { services: { some: { serviceId } } } } }),
      prisma.user.findMany({ where: { role: "STYLIST", services: { some: { serviceId } }, ...(stylistId ? { id: stylistId } : {}) }, select: { id: true } }),
      prisma.appointment.findMany({ where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart }, status: { in: ["PENDING", "CONFIRMED"] } }, select: { stylistId: true, startsAt: true, endsAt: true, status: true } }),
      prisma.timeOff.findMany({ where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } }, select: { stylistId: true, startsAt: true, endsAt: true } }),
    ]);
    const slots = getAvailableSlots({ localDate, timezone, serviceId, durationMinutes: service.durationMinutes, bufferMinutes: settings?.bufferMinutes ?? 0, intervalMinutes: settings?.slotIntervalMinutes ?? 15, leadMinutes: settings?.bookingLeadMinutes ?? 60, windowDays: settings?.bookingWindowDays ?? 60, now: new Date(), requestedStylistId: stylistId, rules: hours.map((h) => ({ weekday: h.weekday, startMin: h.startMin, endMin: h.endMin, breakStartMin: h.breakStartMin, breakEndMin: h.breakEndMin, stylistId: h.stylistId, services: [serviceId] })), bookings: bookings.map((item) => ({ stylistId: item.stylistId, start: item.startsAt, end: item.endsAt, status: item.status })), timeOff: timeOff.map((item) => ({ stylistId: item.stylistId, start: item.startsAt, end: item.endsAt })) });
    const selected = slots.find((slot) => slot.start.getTime() === start.getTime() && stylists.some((stylist) => stylist.id === slot.stylistId));
    if (!selected) return jsonError("That time has just become unavailable. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    const status = settings?.manualApproval ? "PENDING" : "CONFIRMED";
    const reference = `BW-${new Date().getFullYear()}-${randomInt(100000, 999999)}`;
    const appointment = await prisma.$transaction(async (tx) => {
      const created = await tx.appointment.create({ data: { reference, customerId: session.user.id, stylistId: selected.stylistId, serviceId, startsAt: selected.start, endsAt: selected.end, status, quotedPrice: service.price, paymentStatus: "PAYMENT_DUE_AT_SALON", customerNote: note || null }, include: { service: true, stylist: { select: { name: true } } } });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: "BOOKING_CREATED", entity: "Appointment", entityId: created.id, details: { reference: created.reference, status } } });
      return created;
    }, { isolationLevel: "Serializable" });
    return jsonOk({ appointment }, 201);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && ["P2004", "P2034"].includes(String(error.code))) return jsonError("That time was booked a moment ago. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    if (error instanceof Error && error.message.includes("23P01")) return jsonError("That time was booked a moment ago. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    return jsonError(safeMessage(error), 500, "BOOKING_CREATE_ERROR");
  }
}
