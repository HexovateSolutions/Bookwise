import { z } from "zod";
import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";

const input = z.object({ requestId: z.string().min(1), action: z.enum(["fulfill", "reject"]) });

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  try {
    const requests = await prisma.accountDeletionRequest.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, take: 100 });
    const users = await prisma.user.findMany({ where: { id: { in: requests.map((item) => item.userId) } }, select: { id: true, name: true, email: true } });
    const byId = new Map(users.map((user) => [user.id, user]));
    return jsonOk({ requests: requests.map((item) => ({ ...item, user: byId.get(item.userId) ?? null })) });
  } catch (error) { return jsonError(safeMessage(error), 500, "DELETION_REQUEST_READ_ERROR"); }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") return jsonError("Admin access is required.", 403, "FORBIDDEN");
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Choose a valid account request.", 422, "VALIDATION_ERROR");
  try {
    await prisma.$transaction(async (tx) => {
      const item = await tx.accountDeletionRequest.findUnique({ where: { id: parsed.data.requestId } });
      if (!item || item.status !== "OPEN") throw new Error("REQUEST_NOT_OPEN");
      if (parsed.data.action === "fulfill") {
        const user = await tx.user.findUnique({ where: { id: item.userId } });
        if (!user) throw new Error("USER_NOT_FOUND");
        await tx.passwordReset.deleteMany({ where: { email: user.email } });
        await tx.user.update({ where: { id: user.id }, data: { active: false, sessionRevokedAt: new Date(), name: "Deleted customer", email: `deleted-${user.id}@bookwise.invalid`, phone: null, image: null, bio: null, passwordHash: randomBytes(48).toString("hex") } });
      }
      await tx.accountDeletionRequest.update({ where: { id: item.id }, data: { status: parsed.data.action === "fulfill" ? "FULFILLED" : "REJECTED", handledAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: `ACCOUNT_DELETION_${parsed.data.action.toUpperCase()}`, entity: "AccountDeletionRequest", entityId: item.id, details: { userId: item.userId } } });
    });
    return jsonOk({ message: parsed.data.action === "fulfill" ? "Personal account details were removed. Appointment records were retained." : "The account deletion request was closed." });
  } catch (error) {
    if (error instanceof Error && error.message === "REQUEST_NOT_OPEN") return jsonError("That request has already been handled.", 409, "REQUEST_CLOSED");
    if (error instanceof Error && error.message === "USER_NOT_FOUND") return jsonError("The customer account was not found.", 404, "USER_NOT_FOUND");
    return jsonError(safeMessage(error), 500, "DELETION_REQUEST_UPDATE_ERROR");
  }
}
