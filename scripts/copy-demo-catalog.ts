import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../src/generated/prisma/client.ts";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

// Copy only the public catalogue. Never copy customer accounts, bookings,
// staff contact details, or password hashes into the demo database.
async function main() {
  const sourceUrl = new URL(process.env.DATABASE_URL ?? "");
  const targetUrl = new URL(process.env.DEMO_DATABASE_URL ?? "");
  const canonicalHost = (host: string) => host.replace("-pooler.", ".");
  if (!['postgres:', 'postgresql:'].includes(sourceUrl.protocol) ||
      !['postgres:', 'postgresql:'].includes(targetUrl.protocol) ||
      canonicalHost(sourceUrl.hostname) === canonicalHost(targetUrl.hostname) ||
      !/^ep-winter-lake-boonakpv(?:-pooler)?\.c-11\.us-east-2\.aws\.neon\.tech$/.test(targetUrl.hostname) ||
      targetUrl.pathname !== "/neondb") throw new Error("Invalid database targets");
  const source = new PrismaClient({ adapter: new PrismaPg({ connectionString: sourceUrl.toString() }) });
  const target = new PrismaClient({ adapter: new PrismaPg({ connectionString: targetUrl.toString() }) });
  try {
    const [services, stylists, settings] = await Promise.all([
      source.service.findMany({ where: { active: true } }),
      source.user.findMany({ where: { role: "STYLIST", active: true }, select: {
        id: true, name: true, bio: true, image: true,
        services: { select: { serviceId: true } },
        workingHours: { select: { weekday: true, startMin: true, endMin: true, breakStartMin: true, breakEndMin: true, active: true } },
      } }),
      source.salonSettings.findUnique({ where: { id: 1 } }),
    ]);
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

main().catch(() => { console.error("Catalogue copy failed. Check the local database configuration privately."); process.exitCode = 1; });
