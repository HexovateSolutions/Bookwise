import test from "node:test";
import assert from "node:assert/strict";
import { salonSettingsInput } from "../src/lib/salon-settings.ts";

test("trims contact email and IANA timezone values before saving", () => {
  const result = salonSettingsInput.safeParse({
    email: " salon@example.com ",
    timezone: " Asia/Karachi ",
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.email, "salon@example.com");
    assert.equal(result.data.timezone, "Asia/Karachi");
  }
});

test("reports invalid timezone in the timezone field", () => {
  const result = salonSettingsInput.safeParse({ timezone: "GMT+5" });

  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(result.error.issues[0]?.path[0], "timezone");
    assert.match(result.error.issues[0]?.message ?? "", /IANA timezone/);
  }
});
