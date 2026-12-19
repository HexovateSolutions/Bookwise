import test from "node:test";
import assert from "node:assert/strict";
import { filterPublicCategory, formatPublicPrice, salonHoursSummary } from "../src/lib/public-catalog.ts";

test("public category filters match categories and preserve all services", () => {
  const menu = [{ category: "HAIR", name: "Cut" }, { category: "SKIN", name: "Facial" }];
  assert.deepEqual(filterPublicCategory(menu, "All services"), menu);
  assert.deepEqual(filterPublicCategory(menu, "Skin"), [{ category: "SKIN", name: "Facial" }]);
  assert.deepEqual(filterPublicCategory(menu, "Nails"), []);
});

test("salon hours show active stylist windows by weekday and combine multiple staff", () => {
  assert.deepEqual(salonHoursSummary([
    { workingHours: [{ weekday: 2, startMin: 540, endMin: 1020, active: true }, { weekday: 3, startMin: 540, endMin: 1020, active: false }] },
    { workingHours: [{ weekday: 2, startMin: 600, endMin: 960, active: true }, { weekday: 4, startMin: 600, endMin: 900, active: true }] },
  ]), ["Tue · 9am–5pm", "Thu · 10am–3pm"]);
});

test("public prices use the salon currency and fall back for invalid currencies", () => {
  assert.equal(formatPublicPrice(68, "USD"), "$68");
  assert.match(formatPublicPrice(6800, "PKR"), /6,800/);
  assert.equal(formatPublicPrice("not-a-price", "USD"), "Price on request");
  assert.equal(formatPublicPrice(68, "invalid"), "$68");
});
