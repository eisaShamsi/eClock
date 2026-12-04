import assert from "node:assert/strict";
import test from "node:test";
import { calculatePrayerHours, PRAYER_EVENTS, PRAYER_METHODS } from "../../app/js/prayer/hijri-calculator.js";

// Reference outputs for the astronomical engine in the founding developer's Hijri Calendar.
// https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/test-prayer.js#L40-L78
const REFERENCE_DAY = { year: 2026, month: 2, day: 16 };
const CASES = [
  {
    city: "Seeq",
    location: { latitude: 23.29, longitude: 57.02, elevation: 400 },
    offset: 4,
    method: "mwl",
    expected: ["05:28", "06:41", "12:27", "15:42", "18:11", "19:20"],
  },
  {
    city: "Amman",
    location: { latitude: 31.95, longitude: 35.93, elevation: 900 },
    offset: 2,
    method: "jordan",
    expected: ["04:55", "06:12", "11:51", "14:59", "17:28", "18:45"],
  },
  {
    city: "Makkah",
    location: { latitude: 21.42, longitude: 39.83 },
    offset: 3,
    method: "ummAlQura",
    expected: ["05:34", "06:51", "12:36", "15:52", "18:19", "19:49"],
  },
  {
    city: "Cairo",
    location: { latitude: 30.04, longitude: 31.24 },
    offset: 2,
    method: "egyptian",
    expected: ["05:07", "06:34", "12:10", "15:20", "17:44", "19:02"],
  },
  {
    city: "Sharjah",
    location: { latitude: 25.3622222, longitude: 55.3911111, elevation: 50 },
    offset: 4,
    method: "uae",
    expected: ["05:34", "06:49", "12:35", "15:48", "18:15", "19:30"],
  },
];

function localClockText(utcHours, offset) {
  const localMinutes = Math.round((utcHours + offset) * 60);
  return [Math.floor(localMinutes / 60), localMinutes % 60]
    .map(part => String(part).padStart(2, "0")).join(":");
}

for (const { city, location, offset, method, expected } of CASES) {
  test(`matches all six frozen astronomical outputs from Hijri Calendar for ${city}`, () => {
    const times = calculatePrayerHours(REFERENCE_DAY, location, { method });
    for (const [index, event] of PRAYER_EVENTS.entries()) {
      assert.ok(Number.isFinite(times[event]), event);
      assert.equal(localClockText(times[event], offset), expected[index], event);
    }
  });
}

test("keeps an event on its actual UTC date on both sides of midnight", () => {
  const singapore = calculatePrayerHours(REFERENCE_DAY, { latitude: 1.3521, longitude: 103.8198 }, {
    method: "singapore",
  });
  const honolulu = calculatePrayerHours(REFERENCE_DAY, { latitude: 21.3069, longitude: -157.8583 });
  assert.ok(singapore.fajr < 0);
  assert.ok(honolulu.isha >= 24);
});

test("follows the Umm al-Qura Ramadan interval and independent Asr shadow ratio", () => {
  const makkah = CASES[2].location;
  const standard = calculatePrayerHours(REFERENCE_DAY, makkah, { method: "ummAlQura" });
  const ramadan = calculatePrayerHours(REFERENCE_DAY, makkah, { method: "ummAlQura", isRamadan: true });
  const hanafi = calculatePrayerHours(REFERENCE_DAY, makkah, { method: "ummAlQura", asrFactor: 2 });
  assert.equal(ramadan.isha - standard.isha, 0.5);
  assert.ok(hanafi.asr > standard.asr);
  assert.equal(hanafi.isha, standard.isha);
});

test("estimates a missing twilight only when the selected high-latitude rule can use a night", () => {
  const date = { year: 2026, month: 6, day: 21 };
  const stockholm = { latitude: 59.3293, longitude: 18.0686 };
  const direct = calculatePrayerHours(date, stockholm);
  const estimated = calculatePrayerHours(date, stockholm, { highLatitude: "oneSeventhNight" });
  assert.equal(direct.fajr, null);
  assert.equal(direct.isha, null);
  assert.ok(estimated.fajr < estimated.sunrise);
  assert.ok(estimated.isha > estimated.maghrib);
  assert.equal(estimated.sunrise, direct.sunrise);

  const polarDay = calculatePrayerHours(date, { latitude: 69.6492, longitude: 18.9553 }, {
    highLatitude: "middleOfNight",
  });
  assert.equal(polarDay.sunrise, null);
  assert.equal(polarDay.maghrib, null);
  assert.equal(polarDay.fajr, null);
  assert.equal(polarDay.isha, null);
});

test("keeps the 22 local calculation profiles and reports invalid calendar data as unavailable", () => {
  assert.equal(PRAYER_METHODS.length, 22);
  assert.ok(PRAYER_METHODS.includes("uae") && PRAYER_METHODS.includes("sharjah"));
  const invalid = calculatePrayerHours({ year: 2026, month: 2, day: 29 }, {
    latitude: 24.45, longitude: 54.65,
  });
  assert.deepEqual(invalid, Object.fromEntries(PRAYER_EVENTS.map(event => [event, null])));
});
