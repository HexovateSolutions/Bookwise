import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

// This opt-in setup can only write to the dedicated Bookwise demo endpoint.
if (process.env.DEMO_INITIALIZE === "1") {
  let url;
  try { url = new URL(process.env.DATABASE_URL ?? ""); } catch { /* rejected below */ }
  if (process.env.VERCEL !== "1" || process.env.VERCEL_ENV !== "production" ||
      !url || !["postgres:", "postgresql:"].includes(url.protocol) ||
      !/^ep-winter-lake-boonakpv(?:-pooler)?\.c-11\.us-east-2\.aws\.neon\.tech$/.test(url.hostname) ||
      url.pathname !== "/neondb" || !process.env.ADMIN_EMAIL) {
    throw new Error("Demo initialization refused. Check the dedicated demo endpoint and setup variables.");
  }
  url.hostname = url.hostname.replace("-pooler.", ".");
  // The initial password is discarded. The owner sets a password through email reset.
  const env = { ...process.env, DATABASE_URL: url.toString(), ADMIN_PASSWORD: randomBytes(32).toString("hex") };
  const prismaCli = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url));
  for (const [label, args] of [
    ["migration", [prismaCli, "migrate", "deploy"]],
    ["base seed", ["--experimental-strip-types", "prisma/seed.ts", "--demo"]],
    ["demo staff", ["--experimental-strip-types", "prisma/seed-demo.ts"]],
  ]) {
    const result = spawnSync(process.execPath, args, { env, encoding: "utf8", maxBuffer: 10_000_000 });
    if (result.status !== 0) throw new Error(`Demo ${label} failed. Check the demo configuration privately.`);
    console.log(`Demo ${label} complete.`);
  }
}
