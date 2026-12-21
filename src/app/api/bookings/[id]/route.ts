import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageBooking, canRescheduleBooking, canTransitionBooking, fromZonedDateTime, getAvailableSlots, isWithinCancellationWindow, localDateKey } from "@/lib/scheduling";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";

const patchSchema = z.object({ action: z.enum(["cancel", "reschedule", "status", "payment"]), start: z.string().datetime().optional(), status: z.enum(["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(), reason: z.string().trim().max(300).optional(), paymentStatus: z.enum(["PAYMENT_DUE_AT_SALON", "PAID_AT_SALON"]).optional() });

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return jsonError("Please sign in first.", 401, "UNAUTHENTICATED");
  const { id } = await context.params;
  try {
    const appointment = await prisma.appointment.findUnique({ where: { id }, include: { service: true, stylist: { select: { id: true, name: true } }, ...(session.user.role === "ADMIN" ? { customer: { select: { id: true, name: true, email: true, phone: true } } } : {}) } });
    if (!appointment) return jsonError("Appointment not found.", 404, "NOT_FOUND");
    if (!canManageBooking({ id: session.user.id, role: session.user.role }, appointment)) return jsonError("You cannot view this appointment.", 403, "FORBIDDEN");
    const history = session.user.role === "ADMIN" ? await prisma.auditLog.findMany({ where: { entity: "Appointment", entityId: id }, include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" } }) : undefined;
    return jsonOk({ appointment, ...(history ? { history } : {}) });
  } catch (error) { return jsonError(safeMessage(error), 500, "BOOKING_READ_ERROR"); }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return jsonError("Please sign in first.", 401, "UNAUTHENTICATED");
  if (!(await checkRateLimit(`booking-change:${rateKey(session.user.id)}`, 20, 60 * 60)) || !(await checkRateLimit(`booking-change-ip:${rateKey(requestAddress(request))}`, 30, 60 * 60))) return jsonError("Too many change attempts. Please wait before trying again.", 429, "RATE_LIMITED");
  const { id } = await context.params;
  const body = patchSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("The requested booking change is incomplete.", 422, "VALIDATION_ERROR");
  try {
    const { action, status, start: startISO, reason, paymentStatus } = body.data;
    const updated = await prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUnique({ where: { id }, include: { service: true } });
      if (!appointment) throw new Error("NOT_FOUND");
      if (!canManageBooking({ id: session.user.id, role: session.user.role }, appointment)) throw new Error("FORBIDDEN");
      let changed;
      if (action === "cancel") {
        if (session.user.role !== "CUSTOMER" && !reason?.trim()) throw new Error("REASON_REQUIRED");
        if (session.user.role === "CUSTOMER") {
          const cancellationHours = (await tx.salonSettings.findUnique({ where: { id: 1 } }))?.cancellationHours ?? 24;
          if (isWithinCancellationWindow(appointment.startsAt, new Date(), cancellationHours)) throw new Error("CANCELLATION_WINDOW");
        }
        const stylistCancel = session.user.role === "STYLIST" && ["PENDING", "CONFIRMED"].includes(appointment.status);
        if (!stylistCancel && !canTransitionBooking(appointment.status, "CANCELLED", session.user.role)) throw new Error("INVALID_TRANSITION");
        changed = await tx.appointment.update({ where: { id }, data: { status: "CANCELLED", cancellationReason: reason ?? (session.user.role === "CUSTOMER" ? "Cancelled by customer" : "Cancelled by staff") } });
      } else if (action === "status" && status) {
        // Customer cancellations must go through the policy check above.
        if (session.user.role === "CUSTOMER" || status === "CANCELLED") throw new Error("INVALID_TRANSITION");
        if (!canTransitionBooking(appointment.status, status, session.user.role)) throw new Error("INVALID_TRANSITION");
        changed = await tx.appointment.update({ where: { id }, data: { status } });
      } else if (action === "payment" && paymentStatus && (session.user.role === "ADMIN" || (session.user.role === "STYLIST" && paymentStatus === "PAID_AT_SALON" && ["CONFIRMED", "COMPLETED"].includes(appointment.status)))) {
        changed = await tx.appointment.update({ where: { id }, data: { paymentStatus } });
      } else if (action === "reschedule" && startISO && session.user.role !== "STYLIST") {
        if (!canRescheduleBooking(appointment.status, appointment.startsAt, session.user.role, new Date())) throw new Error("INVALID_TRANSITION");
        const settings = await tx.salonSettings.findUnique({ where: { id: 1 } });
        const start = new Date(startISO);
        const timezone = settings?.timezone ?? "America/Los_Angeles";
        const localDate = localDateKey(start, timezone);
        const dayStart = fromZonedDateTime(localDate, 0, timezone);
        const dayEnd = fromZonedDateTime(localDate, 1440, timezone);
        const [hours, bookings, timeOff] = await Promise.all([
          tx.workingHour.findMany({ where: { active: true, weekday: new Date(`${localDate}T00:00:00Z`).getUTCDay(), stylist: { role: "STYLIST", active: true, services: { some: { serviceId: appointment.serviceId } } }, ...(appointment.stylistId ? { stylistId: appointment.stylistId } : {}) } }),
          tx.appointment.findMany({ where: { id: { not: id }, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart }, status: { in: ["PENDING", "CONFIRMED"] } }, select: { stylistId: true, startsAt: true, endsAt: true, status: true } }),
          tx.timeOff.findMany({ where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } } }),
        ]);
        const slots = getAvailableSlots({ localDate, timezone, serviceId: appointment.serviceId, durationMinutes: appointment.service.durationMinutes, bufferMinutes: settings?.bufferMinutes ?? 0, intervalMinutes: settings?.slotIntervalMinutes ?? 15, leadMinutes: settings?.bookingLeadMinutes ?? 60, windowDays: settings?.bookingWindowDays ?? 60, now: new Date(), requestedStylistId: appointment.stylistId ?? undefined, rules: hours.map((h) => ({ weekday: h.weekday, startMin: h.startMin, endMin: h.endMin, breakStartMin: h.breakStartMin, breakEndMin: h.breakEndMin, stylistId: h.stylistId, services: [appointment.serviceId] })), bookings: bookings.map((item) => ({ stylistId: item.stylistId, start: item.startsAt, end: item.endsAt, status: item.status })), timeOff: timeOff.map((item) => ({ stylistId: item.stylistId, start: item.startsAt, end: item.endsAt })) });
        const slot = slots.find((item) => item.start.getTime() === start.getTime());
        if (!slot) throw new Error("SLOT_UNAVAILABLE");
        changed = await tx.appointment.update({ where: { id }, data: { startsAt: slot.start, endsAt: slot.end, stylistId: slot.stylistId } });
      } else throw new Error("INVALID_ACTION");
      await tx.auditLog.create({ data: { actorId: session.user.id, action: `BOOKING_${action.toUpperCase()}`, entity: "Appointment", entityId: id, details: {
        from: appointment.status, to: changed.status, ...(reason ? { reason } : {}),
        ...(action === "payment" ? { previousPaymentStatus: appointment.paymentStatus, paymentStatus: changed.paymentStatus } : {}),
        ...(action === "reschedule" ? { previousStart: appointment.startsAt.toISOString(), start: changed.startsAt.toISOString(), previousStylistId: appointment.stylistId, stylistId: changed.stylistId } : {}),
      } } });
      return changed;
    }, { isolationLevel: "Serializable" });
    return jsonOk({ appointment: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "NOT_FOUND") return jsonError("Appointment not found.", 404, "NOT_FOUND");
    if (message === "FORBIDDEN") return jsonError("You cannot change this appointment.", 403, "FORBIDDEN");
    if (message === "REASON_REQUIRED") return jsonError("Add a cancellation reason.", 422, "REASON_REQUIRED");
    if (typeof error === "object" && error && "code" in error && ["P2004", "P2034"].includes(String(error.code))) return jsonError("The booking changed or that time is no longer available. Refresh and try again.", 409, "BOOKING_CONFLICT");
    if (message === "CANCELLATION_WINDOW") return jsonError("This appointment is within the cancellation window. Contact the salon for help.", 409, "CANCELLATION_WINDOW");
    if (message === "SLOT_UNAVAILABLE" || message.includes("23P01")) return jsonError("That time is no longer available. Choose another open time.", 409, "SLOT_UNAVAILABLE");
    if (message === "INVALID_TRANSITION" || message === "INVALID_ACTION") return jsonError("This change is not allowed for the current booking status.", 422, "INVALID_TRANSITION");
    return jsonError(safeMessage(error), 500, "BOOKING_UPDATE_ERROR");
  }
}
