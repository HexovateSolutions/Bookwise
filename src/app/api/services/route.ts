import { prisma } from "@/lib/prisma";
import { demoServices } from "@/lib/demo-data";
import { jsonOk, safeMessage, jsonError } from "@/lib/http";

export async function GET() {
  if (!process.env.DATABASE_URL) return jsonOk({ services: demoServices, demo: true });
  try {
    const services = await prisma.service.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] });
    return jsonOk({ services });
  } catch (error) { return jsonError(safeMessage(error), 503, "DATABASE_UNAVAILABLE"); }
}
