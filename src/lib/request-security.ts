/** Browser mutations must come from the application's own origin. */
export function isTrustedMutation(method: string, path: string, origin: string | null, fetchSite: string | null, contentType: string | null, allowedOrigins: string[]): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) return true;
  // Auth.js validates its own CSRF tokens for its form endpoints.
  if (path.startsWith("/api/auth/")) return true;
  if (fetchSite === "cross-site") return false;
  if (origin && !allowedOrigins.includes(origin)) return false;
  if (path === "/api/profile" && method.toUpperCase() === "POST" && origin && !contentType) return true;
  return contentType?.split(";")[0].trim().toLowerCase() === "application/json";
}

export function safeHttpsUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
}
