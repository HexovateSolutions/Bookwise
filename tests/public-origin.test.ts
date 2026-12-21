import test from "node:test";
import assert from "node:assert/strict";
import { publicOrigin } from "../src/lib/public-origin.ts";

test("uses the configured origin or Vercel production domain for reset links", () => {
  assert.equal(publicOrigin({ AUTH_URL:"https://bookwise.example", VERCEL_PROJECT_PRODUCTION_URL:"other.vercel.app" }), "https://bookwise.example");
  assert.equal(publicOrigin({ NODE_ENV:"production", VERCEL_PROJECT_PRODUCTION_URL:"bookwise-demo.vercel.app" }), "https://bookwise-demo.vercel.app");
  assert.equal(publicOrigin({ NODE_ENV:"development" }), "http://localhost:3000");
});

test("rejects invalid origins and missing production configuration", () => {
  assert.equal(publicOrigin({ NODE_ENV:"production" }), null);
  assert.equal(publicOrigin({ AUTH_URL:"https://user:password@example.com" }), null);
  assert.equal(publicOrigin({ VERCEL_PROJECT_PRODUCTION_URL:"example.com/path", NODE_ENV:"production" }), null);
  assert.equal(publicOrigin({ AUTH_URL:"https://example.com/path" }), null);
});
