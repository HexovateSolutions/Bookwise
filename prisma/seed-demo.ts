import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.ts";

const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.DEMO_INITIALIZE !== "1" || process.env.VERCEL !== "1" ||
    process.env.VERCEL_ENV !== "production" ||
    !/^ep-winter-lake-boonakpv(?:-pooler)?\.c-11\.us-east-2\.aws\.neon\.tech$/.test(url.hostname) ||
    url.pathname !== "/neondb") throw new Error("Demo seed refused.");

await prisma.salonSettings.updateMany({ where: { id: 1, name: "BookWise Salon", address: "" }, data: {
  name: "BookWise Demo Salon", address: "123 Demo Street", timezone: "America/New_York",
} });
const stylist = await prisma.user.upsert({
  where: { email: "stylist-demo@example.invalid" },
  create: { name: "Alex Demo", email: "stylist-demo@example.invalid", role: "STYLIST",
    bio: "Demo stylist for exploring BookWise services.",
    passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 12) },
  update: {},
});
for (const service of await prisma.service.findMany()) {
  await prisma.stylistService.upsert({ where: { stylistId_serviceId: { stylistId: stylist.id, serviceId: service.id } },
    create: { stylistId: stylist.id, serviceId: service.id }, update: {} });
}
for (let weekday = 0; weekday < 7; weekday++) {
  await prisma.workingHour.upsert({ where: { stylistId_weekday: { stylistId: stylist.id, weekday } },
    create: { stylistId: stylist.id, weekday, startMin: 540, endMin: 1020 }, update: {} });
}
await prisma.$disconnect();
