const errors = [];
function parseUrl(name) {
  try { return new URL(process.env[name]); } catch { errors.push(name + " must be a valid URL"); return null; }
}
const database = parseUrl("DATABASE_URL");
if (database && !["postgres:", "postgresql:"].includes(database.protocol)) errors.push("DATABASE_URL must use PostgreSQL");
const auth = parseUrl("AUTH_URL");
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
