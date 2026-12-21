type OriginEnvironment = Record<string, string | undefined>;

export function publicOrigin(env: OriginEnvironment): string | null {
  const explicit = env.AUTH_URL?.trim();
  if (explicit) {
    try {
      const url = new URL(explicit);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return null;
      if (env.NODE_ENV === "production" && url.protocol !== "https:" &&
        !["localhost", "127.0.0.1"].includes(url.hostname)) return null;
      return url.origin;
    } catch { return null; }
  }
  const domain = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (domain && /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(domain) && domain.includes(".")) {
    try { return new URL("https://" + domain).origin; } catch { return null; }
  }
  return env.NODE_ENV === "production" ? null : "http://localhost:3000";
}
