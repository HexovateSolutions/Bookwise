import { prisma } from "@/lib/prisma";
import { jsonOk } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return jsonOk({ status: "ok" });
  } catch {
    console.error(JSON.stringify({ level: "error", event: "database_health_failed" }));
    return jsonOk({ status: "unavailable" }, 503);
  }
}
