import { NextResponse } from "next/server";

export function jsonError(message: string, status = 400, code = "BAD_REQUEST") {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function safeMessage(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error && typeof error.code === "string" && /^P\d{4}$/.test(error.code) ? error.code : "UNEXPECTED";
  console.error(JSON.stringify({ level: "error", event: "request_failed", code }));
  return "Something went wrong. Please try again.";
}
