import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookingInput, createBookingForCustomer } from "@/lib/booking-create";
import { fromZonedDateTime, localDateKey } from "@/lib/scheduling";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey } from "@/lib/rate-limit";
import type { Prisma } from "@/generated/prisma/client";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const filters = z.object({
  q: z.string().trim().max(100).optional(), stylist: z.string().max(100).optional(), service: z.string().max(100).optional(),
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional(),
  from: date.optional(), to: date.optional(), page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(25),
});
const walkIn = bookingInput.extend({ customerId: z.string().min(1) });

export async function GET(request: Request) {
  if ((await auth())?.user?.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  const parsed = filters.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return jsonError("Review the booking filters.", 422, "VALIDATION_ERROR");
  const f = parsed.data;
  try {
    const timezone = (await prisma.salonSettings.findUnique({ where: { id: 1 } }))?.timezone ?? "America/Los_Angeles";
    let from: Date | undefined, until: Date | undefined;
    try {
      if (f.from) from = fromZonedDateTime(f.from, 0, timezone);
      if (f.to) until = fromZonedDateTime(f.to, 1440, timezone);
      if (from && until && (until <= from || until.getTime() - from.getTime() > 367 * 86400000)) throw new Error();
    } catch { return jsonError("Choose a valid date range of at most one year.", 422, "VALIDATION_ERROR"); }
    const where: Prisma.AppointmentWhereInput = {
      ...(f.stylist ? { stylistId: f.stylist } : {}), ...(f.service ? { serviceId: f.service } : {}), ...(f.status ? { status: f.status } : {}),
      ...(from || until ? { startsAt: { ...(from ? { gte: from } : {}), ...(until ? { lt: until } : {}) } } : {}),
      ...(f.q ? { OR: [{ reference: { contains: f.q, mode: "insensitive" } }, { customer: { name: { contains: f.q, mode: "insensitive" } } }, { customer: { email: { contains: f.q, mode: "insensitive" } } }] } : {}),
    };
    const now = new Date(), today = localDateKey(now, timezone);
    const dayStart = fromZonedDateTime(today, 0, timezone), dayEnd = fromZonedDateTime(today, 1440, timezone);
    const [appointments, total, todayCount, upcoming, cancelled] = await Promise.all([
      prisma.appointment.findMany({ where, include: { customer: { select: { id: true, name: true, email: true, phone: true } }, stylist: { select: { id: true, name: true } }, service: { select: { id: true, name: true } } }, orderBy: [{ startsAt: f.from ? "asc" : "desc" }, { id: "asc" }], skip: (f.page - 1) * f.size, take: f.size }),
      prisma.appointment.count({ where }),
      prisma.appointment.count({ where: { startsAt: { gte: dayStart, lt: dayEnd }, status: { in: ["PENDING", "CONFIRMED"] } } }),
      prisma.appointment.count({ where: { startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } } }),
      prisma.appointment.count({ where: { status: "CANCELLED" } }),
    ]);
    return jsonOk({ appointments, total, page: f.page, size: f.size, timezone, today, summary: { today: todayCount, upcoming, cancelled } });
  } catch (error) { return jsonError(safeMessage(error), 500, "ADMIN_BOOKINGS_ERROR"); }
}

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  if (!(await checkRateLimit(`admin-booking:${rateKey(session.user.id)}`, 60, 3600))) return jsonError("Too many booking attempts.", 429, "RATE_LIMITED");
  const parsed = walkIn.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Choose a customer, service and time.", 422, "VALIDATION_ERROR");
  return createBookingForCustomer(parsed.data, parsed.data.customerId, session.user.id, { walkIn: true });
}
