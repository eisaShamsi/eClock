import assert from "node:assert/strict";
import test from "node:test";
import { getSuhailRegion, SUHAIL_REFERENCE } from "../../app/js/duror/suhail.js";

test("matches the Hijri Calendar v5.0 Zayed Z-2 anchors and UAE fixtures", () => {
  assert.deepEqual(SUHAIL_REFERENCE, { month: 8, day: 15 });
  for (const [latitude, longitude, month, day] of [
    [12, 45, 7, 26],
    [17, 54.1, 8, 3],
    [23, 54.0, 8, 15],
    [24.45, 54.4, 8, 17],
    [25.35, 55.4, 8, 18],
    [30, 48.0, 8, 24],
    [36, 36.3, 9, 9],
  ]) {
    assert.deepEqual(getSuhailRegion(latitude, longitude), { month, day, source: "zayed" });
  }
});

test("uses the nearest reference city outside the equation through 37 degrees north", () => {
  const aden = { month: 8, day: 7, source: "reference-city" };
  const damascus = { month: 9, day: 20, source: "reference-city" };
  assert.deepEqual(getSuhailRegion(0, 45), aden);
  assert.deepEqual(getSuhailRegion(11.99, 45), aden);
  assert.deepEqual(getSuhailRegion(36.5, 36.3), damascus);
  assert.deepEqual(getSuhailRegion(37, 36.3), damascus);
  assert.equal(getSuhailRegion(37.01, 36.3), null);
});

test("rejects incomplete coordinates and invalid degrees", () => {
  for (const [latitude, longitude] of [[null, 54], [NaN, 54], [-91, 54], [24.45, undefined], [24.45, 181]]) {
    assert.equal(getSuhailRegion(latitude, longitude), null);
  }
});
