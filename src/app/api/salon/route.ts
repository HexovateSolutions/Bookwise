import { prisma } from "@/lib/prisma";
import { jsonOk, safeMessage, jsonError } from "@/lib/http";

export async function GET() {
  if (!process.env.DATABASE_URL) return jsonOk({ salon: { name: "BookWise Salon", timezone: "America/Los_Angeles", currency: "USD", address: "128 Willow Lane, Los Angeles", phone: "(555) 014-0128", email: "hello@bookwise.example" }, demo: true });
  try { const salon = await prisma.salonSettings.findUnique({ where: { id: 1 } }); return jsonOk({ salon }); }
  catch (error) { return jsonError(safeMessage(error), 503, "DATABASE_UNAVAILABLE"); }
}
