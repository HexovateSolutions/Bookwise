import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk, safeMessage } from "@/lib/http";
import { checkRateLimit, rateKey, requestAddress } from "@/lib/rate-limit";
import { authPolicy, registrationInput } from "@/lib/auth-inputs";

export async function POST(request: Request) {
  try {
    if (!(await checkRateLimit(`register:${rateKey(requestAddress(request))}`, authPolicy.registrationAttempts, authPolicy.registrationWindowSeconds))) return jsonError("Too many attempts. Please wait before trying again.", 429, "RATE_LIMITED");
    const parsed = registrationInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Enter a valid name and email. Passwords must have at least 10 characters.", 422, "VALIDATION_ERROR");
    const { name, email, password, phone } = parsed.data;
    const user = await prisma.user.create({ data: { name, email, passwordHash: await hash(password, 12), phone, role: "CUSTOMER" }, select: { id: true, name: true, email: true } });
    return jsonOk({ user }, 201);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") return jsonError("An account with this email already exists.", 409, "EMAIL_EXISTS");
    return jsonError(safeMessage(error), 500, "SERVER_ERROR");
  }
}
