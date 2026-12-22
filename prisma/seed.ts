import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.ts";

const { hash } = bcrypt;
const demo = process.argv.includes("--demo");
if (demo) {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (process.env.DEMO_INITIALIZE !== "1" || process.env.VERCEL !== "1" ||
      process.env.VERCEL_ENV !== "production" ||
      !/^ep-winter-lake-boonakpv(?:-pooler)?\.c-11\.us-east-2\.aws\.neon\.tech$/.test(url.hostname) ||
      url.pathname !== "/neondb") throw new Error("Demo seed refused.");
}

const services = [
  { slug:"signature-cut", name:"Signature cut", category:"HAIR" as const, description:"A considered cut, wash and finish tailored to your hair.", includes:["Consultation","Wash and cut","Blow dry"], durationMinutes:60, price:"68.00", priceEstimate:false },
  { slug:"gloss-and-tone", name:"Gloss & tone", category:"HAIR" as const, description:"A soft, dimensional refresh with a glossy finish.", includes:["Color consultation","Gloss","Style"], durationMinutes:90, price:"112.00", priceEstimate:true },
  { slug:"renewal-facial", name:"Renewal facial", category:"SKIN" as const, description:"A restorative facial with a gentle, personalized treatment.", includes:["Skin consultation","Cleanse and exfoliation","Hydrating mask"], durationMinutes:60, price:"95.00", priceEstimate:false },
  { slug:"classic-manicure", name:"Classic manicure", category:"NAILS" as const, description:"A clean shape, cuticle care and a polished finish.", includes:["Shape and cuticle care","Hand massage","Polish"], durationMinutes:45, price:"48.00", priceEstimate:false },
  { slug:"event-makeup", name:"Event makeup", category:"MAKEUP" as const, description:"A polished look for your next occasion.", includes:["Skin prep","Custom makeup","Finishing touches"], durationMinutes:75, price:"88.00", priceEstimate:true },
];

if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
  throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD with at least 12 characters in .env before seeding.");
}

await prisma.salonSettings.upsert({ where:{id:1}, create:{id:1}, update:{} });
const release = process.argv.includes("--release");
if (!release) {
  for (const service of services) {
    await prisma.service.upsert({ where:{slug:service.slug}, create:service, update:demo ? {} : service });
  }
}
const email=process.env.ADMIN_EMAIL.trim().toLowerCase();
const passwordHash=await hash(process.env.ADMIN_PASSWORD,12);
const admin = await prisma.user.upsert({
  where:{email},
  create:{name:"Salon Admin",email,passwordHash,role:"ADMIN"},
  update:{},
  select:{role:true},
});
if (admin.role !== "ADMIN") throw new Error("ADMIN_EMAIL belongs to an existing non-admin account. Choose a different admin email.");
console.log(release ? "BookWise release seed complete: settings and administrator configured." : `BookWise seed complete: ${services.length} services and administrator configured.`);
await prisma.$disconnect();
