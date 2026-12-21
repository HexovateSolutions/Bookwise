import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { isSalonImage, salonImages, serviceImage, stylistDetailImage } from "../src/lib/salon-imagery.ts";

test("all salon image fallbacks are local assets", () => {
  for (const image of Object.values(salonImages)) {
    assert(isSalonImage(image));
    assert(existsSync(join(process.cwd(), "public", image)));
  }
  assert.equal(isSalonImage("/images/salon/../private"), false);
  assert.equal(isSalonImage("https://example.test/photo.webp"), false);
});

test("service and stylist imagery follows the service category", () => {
  assert.equal(serviceImage("gloss-and-tone", "HAIR"), salonImages.color);
  assert.equal(serviceImage("custom-facial", "SKIN"), salonImages.facial);
  assert.equal(serviceImage("unknown", "OTHER"), salonImages.interior);
  assert.equal(stylistDetailImage(["s"], [{ id: "s", slug: "custom", category: "NAILS" }]), salonImages.nails);
  assert.equal(stylistDetailImage([], []), salonImages.styling);
});
