import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { authPolicy, passwordResetCompleteInput } from "@/lib/auth-inputs";

export async function POST(request: Request) {
  const body = passwordResetCompleteInput.safeParse(await request.json().catch(() => null));
  if (!body.success) return jsonError("The reset link or password is invalid.", 422, "VALIDATION_ERROR");
  try {
    if (!(await checkRateLimit(`reset-complete:${rateKey(requestAddress(request))}`, authPolicy.resetCompletionAttempts, authPolicy.resetWindowSeconds)))
      return jsonError("Too many attempts. Please wait before trying again.", 429, "RATE_LIMITED");
    const tokenHash = createHash("sha256").update(body.data.token).digest("hex");
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });
    if (!reset || reset.expiresAt.getTime() < Date.now()) throw new Error("RESET_LINK_INVALID");
    const passwordHash = await hash(body.data.password, 12);
    await prisma.$transaction(async tx => {
      const claimed = await tx.passwordReset.deleteMany({ where: { id: reset.id, expiresAt: { gt: new Date() } } });
      if (claimed.count !== 1) throw new Error("RESET_LINK_INVALID");
      const user = await tx.user.update({ where: { email: reset.email }, data: { passwordHash, sessionRevokedAt: new Date() } });
      await tx.passwordReset.deleteMany({ where: { email: reset.email } });
      await tx.auditLog.create({ data: { action: "PASSWORD_RESET", entity: "User", entityId: user.id, details: { method: "email_link" } } });
    });
    return jsonOk({ message: "Your password has been updated. You can sign in now." });
  } catch (error) {
    if (error instanceof Error && error.message === "RESET_LINK_INVALID")
      return jsonError("This reset link has expired or has already been used. Request a new one.", 410, "RESET_LINK_INVALID");
    return jsonError(safeMessage(error), 500, "RESET_COMPLETE_ERROR");
  }
}
