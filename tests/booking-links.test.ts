import test from "node:test";
import assert from "node:assert/strict";
import { signInToBookHref } from "../src/lib/booking-links.ts";

test("sign-in link remains available for a chosen service before a time is selected", () => {
  const href = signInToBookHref({ serviceId: "service-42" });
  const url = new URL(href, "http://localhost:3000");
  assert.equal(url.pathname, "/login");
  assert.equal(url.searchParams.get("callbackUrl"), "/book?service=service-42");
});

test("sign-in link retains selected stylist and reschedule context", () => {
  const href = signInToBookHref({ serviceId: "service-42", stylistId: "stylist-7", rescheduleId: "booking-9" });
  const url = new URL(href, "http://localhost:3000");
  const callback = new URL(url.searchParams.get("callbackUrl")!, "http://localhost:3000");
  assert.equal(callback.pathname, "/book");
  assert.equal(callback.searchParams.get("service"), "service-42");
  assert.equal(callback.searchParams.get("stylist"), "stylist-7");
  assert.equal(callback.searchParams.get("reschedule"), "booking-9");
});
