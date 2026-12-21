import { z } from "zod";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey } from "@/lib/rate-limit";

const query = z.object({ q: z.string().trim().max(100).optional(), role: z.enum(["CUSTOMER", "STYLIST"]).optional(), page: z.coerce.number().int().min(1).max(100000).default(1) });
const change = z.object({ id: z.string().min(1), active: z.boolean() });
const newCustomer = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(254).transform(x => x.toLowerCase()), phone: z.string().trim().max(30).optional() });

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  if (!(await checkRateLimit(`admin-customer:${rateKey(session.user.id)}`, 30, 3600))) return jsonError("Too many account creations.", 429, "RATE_LIMITED");
  const parsed = newCustomer.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter a valid customer name and email.", 422, "VALIDATION_ERROR");
  try {
    const passwordHash = await hash(randomBytes(48).toString("base64url"), 12);
    const user = await prisma.$transaction(async tx => {
      const created = await tx.user.create({ data: { ...parsed.data, passwordHash, role: "CUSTOMER" }, select: { id: true, name: true, email: true } });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: "CUSTOMER_CREATED", entity: "User", entityId: created.id } });
      return created;
    });
    return jsonOk({ user }, 201);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") return jsonError("An account with this email already exists.", 409, "EMAIL_EXISTS");
    return jsonError(safeMessage(error), 500, "CUSTOMER_CREATE_ERROR");
  }
}

export async function GET(request: Request) {
  if ((await auth())?.user?.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return jsonError("Review the user filters.", 422, "VALIDATION_ERROR");
  const { q, role, page } = parsed.data;
  const where = { role: role ?? { in: ["CUSTOMER" as const, "STYLIST" as const] }, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] } : {}) };
  try {
    const [users, total] = await Promise.all([
      prisma.user.findMany({ where, select: { id: true, name: true, email: true, phone: true, role: true, active: true }, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * 25, take: 25 }),
      prisma.user.count({ where }),
    ]);
    return jsonOk({ users, total, page });
  } catch (error) { return jsonError(safeMessage(error), 500, "USERS_READ_ERROR"); }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  const parsed = change.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Choose a valid account and state.", 422, "VALIDATION_ERROR");
  try {
    const result = await prisma.$transaction(async tx => {
      const user = await tx.user.findFirst({ where: { id: parsed.data.id, role: { in: ["CUSTOMER", "STYLIST"] } }, select: { id: true, active: true } });
      if (!user) return null;
      const updated = await tx.user.update({ where: { id: user.id }, data: { active: parsed.data.active, ...(!parsed.data.active ? { sessionRevokedAt: new Date() } : {}) }, select: { id: true, active: true } });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: "USER_ACCESS_CHANGED", entity: "User", entityId: user.id, details: { from: user.active, to: updated.active } } });
      return updated;
    });
    return result ? jsonOk({ user: result }) : jsonError("Customer or stylist not found.", 404, "NOT_FOUND");
  } catch (error) { return jsonError(safeMessage(error), 500, "USER_UPDATE_ERROR"); }
}
