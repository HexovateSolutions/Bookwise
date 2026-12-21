import { prisma } from "@/lib/prisma";
import { demoStylists } from "@/lib/demo-data";
import { jsonOk, safeMessage, jsonError } from "@/lib/http";

export async function GET() {
  if (!process.env.DATABASE_URL) return jsonOk({ stylists: demoStylists, demo: true });
  try { const stylists = await prisma.user.findMany({ where: { role: "STYLIST", active: true }, select: { id: true, name: true, image: true, bio: true, services: { select: { serviceId: true } }, workingHours: { where: { active: true }, select: { weekday: true, startMin: true, endMin: true, active: true }, orderBy: { weekday: "asc" } } }, orderBy: { name: "asc" } }); return jsonOk({ stylists }); }
  catch (error) { return jsonError(safeMessage(error), 503, "DATABASE_UNAVAILABLE"); }
}
