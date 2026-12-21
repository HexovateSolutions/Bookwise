const errors = [];
function parseUrl(name) {
  try { return new URL(process.env[name]); } catch { errors.push(name + " must be a valid URL"); return null; }
}
const database = parseUrl("DATABASE_URL");
if (database && !["postgres:", "postgresql:"].includes(database.protocol)) errors.push("DATABASE_URL must use PostgreSQL");
const auth = process.env.AUTH_URL ? parseUrl("AUTH_URL") : (() => {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (domain && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(domain) && domain.includes(".")) {
    try { return new URL("https://" + domain); } catch { /* Report below. */ }
  }
  errors.push("AUTH_URL or VERCEL_PROJECT_PRODUCTION_URL must be configured");
  return null;
})();
if (auth && (auth.protocol !== "https:" || auth.username || auth.password || auth.pathname !== "/" || auth.search || auth.hash ||
  ["localhost", "127.0.0.1", "[::1]"].includes(auth.hostname))) errors.push("AUTH_URL must be a public HTTPS origin");
if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) errors.push("AUTH_SECRET must contain at least 32 characters");
if (Boolean(process.env.EMAIL_SERVER) !== Boolean(process.env.EMAIL_FROM)) errors.push("EMAIL_SERVER and EMAIL_FROM must be set together");
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log("Release configuration validated. No database connection was made.");
}
