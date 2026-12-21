import { NextRequest, NextResponse } from "next/server";
import { isTrustedMutation } from "@/lib/request-security";
import { publicOrigin } from "@/lib/public-origin";

export function proxy(request: NextRequest) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 65536) return NextResponse.json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The request is too large." } }, { status: 413, headers: { "Cache-Control": "no-store" } });
  const origins = [request.nextUrl.origin];
  const configuredOrigin = publicOrigin(process.env);
  if (configuredOrigin) origins.push(configuredOrigin);
  if (!isTrustedMutation(request.method, request.nextUrl.pathname, request.headers.get("origin"), request.headers.get("sec-fetch-site"), request.headers.get("content-type"), origins)) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "This request could not be verified. Please reload and try again." } }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*"] };
