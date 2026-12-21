import assert from "node:assert/strict";

const args = process.argv.slice(2);
const index = args.indexOf("--url");
let origin;
try {
  const url = new URL(index >= 0 ? args[index + 1] : "");
  const local = args.includes("--local") && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((!local && url.protocol !== "https:") || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error();
  origin = url.origin;
} catch {
  console.error("Use --url https://your-host or --url http://localhost:PORT --local.");
  process.exit(1);
}
try {
  for (const path of ["/", "/book", "/policies", "/api/health", "/api/services"]) {
    const response = await fetch(origin + path, { redirect: "manual", signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200, path + " status");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff", path + " nosniff");
    assert(response.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"), path + " CSP");
    if (origin.startsWith("https:")) assert(response.headers.get("strict-transport-security"), path + " HSTS");
    if (path === "/api/health") assert.equal((await response.json()).status, "ok");
    console.log("PASS " + path);
  }
} catch {
  console.error("Release smoke check failed. Check hosting health and security headers.");
  process.exitCode = 1;
}
