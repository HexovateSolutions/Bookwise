import test from "node:test";
import assert from "node:assert/strict";
import { isSessionRevoked } from "../src/lib/session-policy.ts";

test("revoked sessions stay invalid after an account is reactivated", () => {
  const revoked = new Date("2026-12-19T12:00:00.500Z");
  assert.equal(isSessionRevoked(undefined, revoked), true);
  assert.equal(isSessionRevoked(revoked.getTime() - 1, revoked), true);
  assert.equal(isSessionRevoked(revoked.getTime(), revoked), true);
  assert.equal(isSessionRevoked(revoked.getTime() + 1, revoked), false);
  assert.equal(isSessionRevoked(undefined, null), false);
});
