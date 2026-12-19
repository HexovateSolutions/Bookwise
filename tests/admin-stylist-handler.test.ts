import test from "node:test";
import assert from "node:assert/strict";
import { createAdminStylistPostHandler } from "../src/lib/admin-stylist-handler.ts";

const validInput = {
  name: "Test Stylist",
  email: "  TEST.STYLIST@example.com ",
  phone: "+1 555 0100",
  bio: "A test profile",
  password: "test-only-temporary-password",
  serviceIds: ["service-hair", "service-skin"],
};

test("stylist POST handler hashes the password and forwards the profile and selected services", async () => {
  let received: unknown;
  let hashedInput: string | undefined;
  const handler = createAdminStylistPostHandler({
    authenticate: async () => ({ user: { id: "admin-1", role: "ADMIN" } }),
    emailExists: async () => false,
    hashPassword: async (password) => {
      hashedInput = password;
      return "bcrypt-hash-only";
    },
    createStylist: async (input, actorId) => {
      received = { input, actorId };
      return { id: "stylist-1", name: input.name, email: input.email };
    },
    safeErrorMessage: () => "Something went wrong.",
  });

  const response = await handler(new Request("http://localhost/api/admin/stylists", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validInput),
  }));
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.equal(hashedInput, validInput.password);
  assert.deepEqual(received, {
    input: {
      name: "Test Stylist",
      email: "test.stylist@example.com",
      phone: "+1 555 0100",
      bio: "A test profile",
      passwordHash: "bcrypt-hash-only",
      serviceIds: ["service-hair", "service-skin"],
    },
    actorId: "admin-1",
  });
  assert.equal(JSON.stringify(result).includes(validInput.password), false);
});

test("stylist POST handler returns a useful conflict for an existing email", async () => {
  const handler = createAdminStylistPostHandler({
    authenticate: async () => ({ user: { id: "admin-1", role: "ADMIN" } }),
    emailExists: async (email) => email === "test.stylist@example.com",
    hashPassword: async () => assert.fail("duplicate email must be rejected before hashing"),
    createStylist: async () => assert.fail("duplicate email must not create a user"),
    safeErrorMessage: () => "Something went wrong.",
  });

  const response = await handler(new Request("http://localhost/api/admin/stylists", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validInput),
  }));
  const result = await response.json();

  assert.equal(response.status, 409);
  assert.equal(result.error.code, "EMAIL_EXISTS");
  assert.match(result.error.message, /already exists/i);
});
