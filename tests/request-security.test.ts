import test from "node:test";
import assert from "node:assert/strict";
import { isTrustedMutation, safeHttpsUrl } from "../src/lib/request-security.ts";

const origin = "http://localhost:3000";
test("browser writes require a trusted origin and JSON", () => {
  assert.equal(isTrustedMutation("PATCH", "/api/bookings/a", origin, "same-origin", "application/json; charset=utf-8", [origin]), true);
  assert.equal(isTrustedMutation("POST", "/api/bookings", "https://evil.example", "cross-site", "application/json", [origin]), false);
  assert.equal(isTrustedMutation("POST", "/api/register", origin, "same-origin", "text/plain", [origin]), false);
  assert.equal(isTrustedMutation("POST", "/api/profile", origin, "same-origin", null, [origin]), true);
  assert.equal(isTrustedMutation("POST", "/api/profile", null, "cross-site", null, [origin]), false);
  assert.equal(isTrustedMutation("POST", "/api/auth/callback/credentials", origin, "same-origin", "application/x-www-form-urlencoded", [origin]), true);
  assert.equal(isTrustedMutation("GET", "/api/services", null, null, null, [origin]), true);
});
test("photo URLs require HTTPS without embedded credentials", () => {
  assert.equal(safeHttpsUrl("https://images.example/photo.webp"), true);
  for (const url of ["http://images.example/a", "javascript:alert(1)", "data:text/html,test", "https://user:pass@images.example/a", "invalid"])
    assert.equal(safeHttpsUrl(url), false);
});
