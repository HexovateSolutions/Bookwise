import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../src/generated/prisma/client.ts";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

let stage = "configuration";
class ConfigurationError extends Error {}

function readUrl(name: "DATABASE_URL" | "DEMO_DATABASE_URL") {
  const value = process.env[name];
  if (!value) throw new ConfigurationError(`${name} is missing in this process.`);
  try { return new URL(value); }
  catch { throw new ConfigurationError(`${name} is not a valid URL.`); }
}

// Report only fixed messages. Driver messages can contain connection details.
function reportError(error: unknown) {
  if (error instanceof ConfigurationError) {
    console.error(`[${stage}] ConfigurationError: ${error.message}`);
    return;
  }
  const code = typeof error === "object" && error !== null
    ? ("code" in error ? error.code : "errorCode" in error ? error.errorCode : undefined)
    : undefined;
  const messages: Record<string, string> = {
    P1000: "Database authentication failed.", P1001: "Database server could not be reached.",
    P1002: "Database connection timed out.", P1003: "Database does not exist.",
    P1010: "Database access was denied.", P1011: "Database TLS connection failed.",
    P2021: "A required table does not exist.", P2022: "A required column does not exist.",
    P2024: "Database connection pool timed out.", P2028: "Database transaction failed or timed out.",
    P2002: "A unique database constraint was violated.", P2003: "A database relationship constraint was violated.",
    ENOTFOUND: "Database hostname could not be resolved.", ECONNREFUSED: "Database connection was refused.",
    ETIMEDOUT: "Database connection timed out.",
    "28P01": "Database authentication failed.", "3D000": "Database does not exist.",
    "42P01": "A required table does not exist.", "42703": "A required column does not exist.",
  };
  const safeCode = typeof code === "string" && Object.hasOwn(messages, code) ? code : "UNKNOWN";
  const knownTypes = ["PrismaClientKnownRequestError", "PrismaClientInitializationError", "PrismaClientValidationError", "PrismaClientUnknownRequestError", "TypeError", "Error"];
  const type = error instanceof Error && knownTypes.includes(error.name) ? error.name : "UnclassifiedError";
  console.error(`[${stage}] ${type} ${safeCode}: ${messages[safeCode] ?? "Unclassified error; raw details withheld."}`);
}

// Copy only the public catalogue. Never copy customer accounts, bookings,
// staff contact details, or password hashes into the demo database.
async function main() {
  const sourceUrl = readUrl("DATABASE_URL");
  const targetUrl = readUrl("DEMO_DATABASE_URL");
  const canonicalHost = (host: string) => host.replace("-pooler.", ".");
  if (!['postgres:', 'postgresql:'].includes(sourceUrl.protocol) ||
      !['postgres:', 'postgresql:'].includes(targetUrl.protocol) ||
      canonicalHost(sourceUrl.hostname) === canonicalHost(targetUrl.hostname) ||
      !/^ep-winter-lake-boonakpv(?:-pooler)?\.c-11\.us-east-2\.aws\.neon\.tech$/.test(targetUrl.hostname) ||
      targetUrl.pathname !== "/neondb") throw new ConfigurationError("URLs must be distinct PostgreSQL databases and the target must match the configured bookwise-demo endpoint.");
  const source = new PrismaClient({ adapter: new PrismaPg({ connectionString: sourceUrl.toString() }) });
  const target = new PrismaClient({ adapter: new PrismaPg({ connectionString: targetUrl.toString() }) });
  try {
    if (process.argv.includes("--diagnose")) {
      stage = "source read-only checks";
      await Promise.all([source.service.count(), source.user.count({ where: { role: "STYLIST" } }), source.salonSettings.count()]);
      console.log("Source read-only checks passed.");
      stage = "demo read-only checks";
      await Promise.all([target.service.count(), target.user.count({ where: { role: "STYLIST" } }), target.salonSettings.count()]);
      console.log("Demo read-only checks passed. No data was copied.");
      return;
    }
    stage = "source catalogue read";
    const [services, stylists, settings] = await Promise.all([
      source.service.findMany({ where: { active: true } }),
      source.user.findMany({ where: { role: "STYLIST", active: true }, select: {
        id: true, name: true, bio: true, image: true,
        services: { select: { serviceId: true } },
        workingHours: { select: { weekday: true, startMin: true, endMin: true, breakStartMin: true, breakEndMin: true, active: true } },
      } }),
      source.salonSettings.findUnique({ where: { id: 1 } }),
    ]);
    stage = "demo catalogue transaction";
    await target.$transaction(async tx => {
      const serviceIds = new Map<string, string>();
      for (const service of services) {
        const { id, createdAt: _created, updatedAt: _updated, ...data } = service;
        void _created; void _updated;
        const copied = await tx.service.upsert({ where: { slug: data.slug }, create: data, update: data });
        serviceIds.set(id, copied.id);
      }
      for (const stylist of stylists) {
        const email = `catalog-${createHash("sha256").update(stylist.id).digest("hex").slice(0, 24)}@example.invalid`;
        const copied = await tx.user.upsert({ where: { email },
          create: { email, name: stylist.name, bio: stylist.bio, image: stylist.image, role: "STYLIST", passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 12) },
          update: { name: stylist.name, bio: stylist.bio, image: stylist.image },
        });
        for (const relation of stylist.services) {
          const serviceId = serviceIds.get(relation.serviceId);
          if (serviceId) await tx.stylistService.upsert({ where: { stylistId_serviceId: { stylistId: copied.id, serviceId } }, create: { stylistId: copied.id, serviceId }, update: {} });
        }
        for (const hour of stylist.workingHours) {
          await tx.workingHour.upsert({ where: { stylistId_weekday: { stylistId: copied.id, weekday: hour.weekday } }, create: { stylistId: copied.id, ...hour }, update: hour });
        }
      }
      if (settings) {
        const { id: _id, createdAt: _created, updatedAt: _updated, openingHours, ...fields } = settings;
        const data = { ...fields, openingHours: openingHours === null ? Prisma.JsonNull : openingHours as Prisma.InputJsonValue };
        void _id; void _created; void _updated;
        await tx.salonSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
      }
    }, { timeout: 120000 });
    console.log(`Demo catalogue copied: ${services.length} services, ${stylists.length} stylists.`);
  } finally { await Promise.all([source.$disconnect(), target.$disconnect()]); }
}

main().catch((error: unknown) => { reportError(error); process.exitCode = 1; });
