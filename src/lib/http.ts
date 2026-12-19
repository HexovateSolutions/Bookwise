import { NextResponse } from "next/server";

export function jsonError(message: string, status = 400, code = "BAD_REQUEST") {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function safeMessage(error: unknown): string {
  return process.env.NODE_ENV === "production" ? "Something went wrong. Please try again." : error instanceof Error ? error.message : "Unexpected error";
}
