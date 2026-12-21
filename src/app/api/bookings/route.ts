import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bookingInput, createBookingForCustomer } from "@/lib/booking-create";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";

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
  if (!(await checkRateLimit(`booking:${rateKey(session.user.id)}`, 12, 3600)) || !(await checkRateLimit(`booking-ip:${rateKey(requestAddress(request))}`, 20, 3600))) return jsonError("Too many booking attempts. Please wait before trying again.", 429, "RATE_LIMITED");
  const parsed = bookingInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Review the service, stylist and appointment time.", 422, "VALIDATION_ERROR");
  return createBookingForCustomer(parsed.data, session.user.id, session.user.id);
}
