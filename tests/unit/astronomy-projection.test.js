import assert from "node:assert/strict";
import test from "node:test";
import { createAstronomyProjection } from "../../app/js/astronomy/projection.js";

const INSTANT = Date.parse("2026-12-08T22:30:00Z");
const ABU_DHABI = Object.freeze({ latitude: 24.4512, longitude: 54.3969, timeZone: "Asia/Dubai" });
const DIGITAL = Object.freeze({ locale: "en-US", numberingSystem: "latn", hourCycle: "h23", clockStyle: "digital" });

test("astronomy uses the observing site's civil day and the clock's numeral and hour format", () => {
  const project = createAstronomyProjection({ resolveTimeZone: () => "America/New_York" });
  const digital = project(INSTANT, ABU_DHABI, { ...DIGITAL, timeZoneChoice: "UTC", showSeconds: true });
  assert.equal(digital.hasLocation, true);
  assert.match(digital.sunrise, /^0[67]\d{2}$/u);
  assert.match(digital.sunset, /^17\d{2}$/u);
  assert.equal(new Date(digital.sunriseInstantMs).toISOString().slice(0, 10), "2026-12-09");

  const analog = project(INSTANT, ABU_DHABI, {
    ...DIGITAL, clockStyle: "analog", locale: "ar-AE", numberingSystem: "arab", hourCycle: "h12",
  });
  assert.equal(analog.sunriseInstantMs, digital.sunriseInstantMs);
  assert.equal(analog.sunsetInstantMs, digital.sunsetInstantMs);
  assert.deepEqual(analog.moon, digital.moon);
  assert.match(analog.sunrise, /[٠-٩]:[٠-٩]{2}/u);
  assert.equal(analog.timeDirection, "auto");
});

test("a Moon face is available without location and a GPS fix supplies localized solar times", () => {
  const project = createAstronomyProjection({ resolveTimeZone: () => "Asia/Dubai" });
  const { latitude, longitude } = ABU_DHABI;
  const noLocation = project(INSTANT, null, DIGITAL);
  assert.equal(noLocation.hasLocation, false);
  assert.equal(noLocation.sunrise, null);
  assert.equal(noLocation.sunsetInstantMs, null);
  assert.ok(noLocation.moon.phase);
  assert.equal(noLocation.moon.rotationDeg, undefined);

  const fix = project(INSTANT, { latitude, longitude }, DIGITAL);
  const city = project(INSTANT, ABU_DHABI, DIGITAL);
  assert.equal(fix.hasLocation, true);
  assert.equal(fix.sunrise, city.sunrise);
  assert.equal(fix.sunset, city.sunset);
  assert.ok(Number.isFinite(fix.moon.rotationDeg));
});
