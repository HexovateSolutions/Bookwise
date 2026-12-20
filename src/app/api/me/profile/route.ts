import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey } from "@/lib/rate-limit";

const input = z.object({
  bio: z.string().trim().max(600),
  image: z.string().trim().max(1000).refine(value => {
    if (!value) return true;
    try { return new URL(value).protocol === "https:"; } catch { return false; }
  }, "Use a valid HTTPS photo URL."),
});

export async function GET() {
  const session = await auth();
  if (session?.user?.role !== "STYLIST") return jsonError("Stylist access is required.", 403, "FORBIDDEN");
  try {
    const profile = await prisma.user.findUnique({ where: { id: session.user.id }, select: {
      name: true, bio: true, image: true,
      services: { select: { service: { select: { id: true, name: true, active: true } } } },
    } });
    return profile ? jsonOk({ profile }) : jsonError("Profile not found.", 404, "NOT_FOUND");
  } catch (error) { return jsonError(safeMessage(error), 500, "PROFILE_READ_ERROR"); }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "STYLIST") return jsonError("Stylist access is required.", 403, "FORBIDDEN");
  if (!(await checkRateLimit(`stylist-profile:${rateKey(session.user.id)}`, 15, 3600))) return jsonError("Too many profile changes. Please try later.", 429, "RATE_LIMITED");
  const body = input.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("Enter a bio up to 600 characters and a valid HTTPS photo URL.", 422, "VALIDATION_ERROR");
  try {
    const profile = await prisma.$transaction(async tx => {
      const updated = await tx.user.update({ where: { id: session.user.id }, data: { bio: body.data.bio || null, image: body.data.image || null }, select: { bio: true, image: true } });
      await tx.auditLog.create({ data: { actorId: session.user.id, action: "STYLIST_PROFILE_UPDATED", entity: "User", entityId: session.user.id } });
      return updated;
    });
    return jsonOk({ profile });
  } catch (error) { return jsonError(safeMessage(error), 500, "PROFILE_UPDATE_ERROR"); }
}
