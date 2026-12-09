import assert from "node:assert/strict";
import test from "node:test";
import { calculateLunarPhase } from "../../app/js/astronomy/moon.js";
import { calculateSolarEvents } from "../../app/js/astronomy/sun.js";

const ABU_DHABI = { latitude: 24.4539, longitude: 54.3773, timeZone: "Asia/Dubai" };
const SYDNEY = { latitude: -33.8688, longitude: 151.2093, timeZone: "Australia/Sydney" };
const TROMSO = { latitude: 69.6492, longitude: 18.9553, timeZone: "Europe/Oslo" };

test("principal lunar phases agree with the US Naval Observatory and work without a location", () => {
  // https://aa.usno.navy.mil/api/moon/phases/year?year=2026
  const cases = [
    ["2026-12-09T00:52:00Z", "new", 0],
    ["2026-12-17T05:42:00Z", "firstQuarter", 0.5],
    ["2026-12-24T01:28:00Z", "full", 1],
    ["2026-12-30T18:59:00Z", "lastQuarter", 0.5],
  ];
  for (const [utc, phase, expected] of cases) {
    const reading = calculateLunarPhase(Date.parse(utc));
    assert.equal(reading.phase, phase);
    assert.ok(Math.abs(reading.illumination - expected) < 0.005, utc);
    assert.equal(reading.rotationDeg, undefined);
  }
  assert.deepEqual(calculateLunarPhase(Date.parse(cases[0][0]), { latitude: 91, longitude: 12 }),
    calculateLunarPhase(Date.parse(cases[0][0])));
  assert.equal(calculateLunarPhase(Infinity), null);
});

test("the Moon's illuminated fraction and orientation match independent observer ephemerides", () => {
  // NASA JPL Horizons Earth-site ephemerides, target 301, Sun target 10, airless, sea level.
  // Illumination quantity 10. Bright-side direction projected from Moon and Sun positions (quantity 4).
  // https://ssd.jpl.nasa.gov/horizons/manual.html
  const cases = [
    ["2026-12-12T13:00:00Z", ABU_DHABI, true, 0.1039575, 131.764],
    ["2026-12-30T03:00:00Z", ABU_DHABI, false, 0.5723353, 278.738],
    ["2026-12-12T09:00:00Z", SYDNEY, true, 0.093901, 215.708],
  ];
  for (const [utc, site, waxing, fraction, clockwiseFromZenith] of cases) {
    const result = calculateLunarPhase(Date.parse(utc), site);
    const angle = (result.rotationDeg + 450 + (waxing ? 0 : 180)) % 360;
    assert.equal(result.waxing, waxing);
    assert.ok(Math.abs(result.illumination - fraction) < 0.001, utc);
    assert.ok(Math.abs(angle - clockwiseFromZenith) < 0.5, utc);
  }
  assert.equal(typeof calculateLunarPhase(Date.parse(cases[0][0]), { latitude: 0, longitude: 0 }).rotationDeg, "number");
});

test("sunrise and sunset match USNO on the local date including DST and the date line", () => {
  const cases = [
    // https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-12&coords=24.4539%2C54.3773&tz=4
    [{ year: 2026, month: 12, day: 12 }, ABU_DHABI, "2026-12-12T02:57:00Z", "2026-12-12T13:36:00Z"],
    // https://aa.usno.navy.mil/api/rstt/oneday?date=2026-03-08&coords=40.7128%2C-74.0060&tz=-5&dst=true
    [{ year: 2026, month: 3, day: 8 }, { latitude: 40.7128, longitude: -74.0060, timeZone: "America/New_York" },
      "2026-03-08T11:19:00Z", "2026-03-08T22:55:00Z"],
    // https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-12&coords=1.8721%2C-157.4278&tz=14
    [{ year: 2026, month: 12, day: 12 }, { latitude: 1.8721, longitude: -157.4278, timeZone: "Pacific/Kiritimati" },
      "2026-12-11T16:23:00Z", "2026-12-12T04:24:00Z"],
  ];
  for (const [date, site, expectedRise, expectedSet] of cases) {
    const { sunrise, sunset } = calculateSolarEvents(date, site);
    assert.ok(Math.abs(sunrise - Date.parse(expectedRise)) < 120_000, `${site.timeZone} sunrise`);
    assert.ok(Math.abs(sunset - Date.parse(expectedSet)) < 120_000, `${site.timeZone} sunset`);
  }
});

test("solar events are absent during polar day and night or without a valid local day and site", () => {
  // USNO classifies the June and December dates as continuously above and below the horizon.
  const noEvents = { sunrise: null, sunset: null };
  assert.deepEqual(calculateSolarEvents({ year: 2026, month: 6, day: 21 }, TROMSO), noEvents);
  assert.deepEqual(calculateSolarEvents({ year: 2026, month: 12, day: 21 }, TROMSO), noEvents);
  assert.deepEqual(calculateSolarEvents({ year: 2011, month: 12, day: 30 }, {
    latitude: -13.8333, longitude: -171.7500, timeZone: "Pacific/Apia",
  }), noEvents);
  assert.deepEqual(calculateSolarEvents({ year: 2026, month: 2, day: 30 }, ABU_DHABI), noEvents);
  assert.deepEqual(calculateSolarEvents({ year: 2026, month: 12, day: 12 }), noEvents);
});
