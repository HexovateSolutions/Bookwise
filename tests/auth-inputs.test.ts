import test from "node:test";
import assert from "node:assert/strict";
import { authPolicy, passwordResetCompleteInput, passwordResetRequestInput, registrationInput } from "../src/lib/auth-inputs.ts";

test("registration normalizes identity fields but preserves password bytes", () => {
  const parsed = registrationInput.parse({ name: "  Hira Fatima  ", email: "  HIRA@example.com ", phone: "  555-0100  ", password: "  password  " });
  assert.deepEqual(parsed, { name: "Hira Fatima", email: "hira@example.com", phone: "555-0100", password: "  password  " });
});

test("registration rejects invalid email and passwords outside policy bounds", () => {
  assert.equal(registrationInput.safeParse({ name: "Hira", email: "not-an-email", password: "long-enough" }).success, false);
  assert.equal(registrationInput.safeParse({ name: "Hira", email: "hira@example.com", password: "short" }).success, false);
  assert.equal(registrationInput.safeParse({ name: "Hira", email: "hira@example.com", password: "x".repeat(129) }).success, false);
});

test("reset requests normalize email and reset completion rejects malformed tokens", () => {
  assert.deepEqual(passwordResetRequestInput.parse({ email: " HIRA@example.com " }), { email: "hira@example.com" });
  assert.equal(passwordResetCompleteInput.safeParse({ token: "short", password: "a-valid-password" }).success, false);
  assert.equal(passwordResetCompleteInput.safeParse({ token: "x".repeat(43), password: "short" }).success, false);
  assert.equal(passwordResetCompleteInput.safeParse({ token: "x".repeat(43), password: "a-valid-password" }).success, true);
});

test("authentication policy uses an eight-hour session and bounded login/reset attempts", () => {
  assert.equal(authPolicy.sessionMaxAgeSeconds, 8 * 60 * 60);
  assert.equal(authPolicy.loginAttempts, 10);
  assert.equal(authPolicy.loginWindowSeconds, 15 * 60);
  assert.equal(authPolicy.resetTokenLifetimeMs, 30 * 60_000);
  assert.ok(authPolicy.resetEmailAttempts < authPolicy.resetIpAttempts);
});
