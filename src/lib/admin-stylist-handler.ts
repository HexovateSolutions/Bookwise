import { z } from "zod";

const input = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(600).optional(),
  password: z.string().min(12).max(128),
  serviceIds: z.array(z.string()).max(30).default([]),
});

type AdminSession = { user?: { id: string; role?: string } | null } | null;
type StylistInput = {
  name: string;
  email: string;
  phone: string | null;
  bio: string | null;
  passwordHash: string;
  serviceIds: string[];
};

type Dependencies = {
  authenticate: () => Promise<AdminSession>;
  emailExists: (email: string) => Promise<boolean>;
  hashPassword: (password: string) => Promise<string>;
  createStylist: (input: StylistInput, actorId: string) => Promise<unknown>;
  safeErrorMessage: (error: unknown) => string;
};

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function error(message: string, status: number, code: string) {
  return json({ error: { code, message } }, status);
}

function prismaCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}

export function createAdminStylistPostHandler(dependencies: Dependencies) {
  return async function POST(request: Request): Promise<Response> {
    const session = await dependencies.authenticate();
    if (session?.user?.role !== "ADMIN" || !session.user.id) {
      return error("Admin access is required.", 403, "FORBIDDEN");
    }

    const body = input.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return error("Enter valid stylist details and a temporary password of at least 12 characters.", 422, "VALIDATION_ERROR");
    }

    const email = body.data.email.toLowerCase();
    try {
      if (await dependencies.emailExists(email)) {
        return error("An account with this email already exists.", 409, "EMAIL_EXISTS");
      }

      const { password, serviceIds, ...profile } = body.data;
      const passwordHash = await dependencies.hashPassword(password);
      const stylist = await dependencies.createStylist({
        name: profile.name,
        email,
        phone: profile.phone || null,
        bio: profile.bio || null,
        passwordHash,
        serviceIds,
      }, session.user.id);

      return json({ stylist }, 201);
    } catch (cause) {
      if (prismaCode(cause) === "P2002") {
        return error("An account with this email already exists.", 409, "EMAIL_EXISTS");
      }
      if (prismaCode(cause) === "P2003") {
        return error("One or more selected services could not be found. Refresh the service list and try again.", 422, "INVALID_SERVICE");
      }
      return error(dependencies.safeErrorMessage(cause), 500, "STYLIST_CREATE_ERROR");
    }
  };
}
