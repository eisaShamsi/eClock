import assert from "node:assert/strict";
import test from "node:test";
import { calculatePrayerHours, PRAYER_EVENTS, PRAYER_METHODS } from "../../app/js/prayer/hijri-calculator.js";

// Calculated outputs captured from the owner's Hijri Calendar v5.1 archive before loading any official tables.
// https://github.com/eisaShamsi/hijri-calendar/blob/a35b13f8f78ccd08ba5496b59eb261e6a683654c/site/prayer-times.js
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
    expected: ["04:56", "06:06", "11:50", "14:59", "17:30", "18:45"],
  },
  {
    city: "Makkah",
    location: { latitude: 21.42, longitude: 39.83 },
    offset: 3,
    method: "ummAlQura",
    expected: ["05:34", "06:50", "12:35", "15:53", "18:19", "19:49"],
  },
  {
    city: "Cairo",
    location: { latitude: 30.04, longitude: 31.24 },
    offset: 2,
    method: "egyptian",
    expected: ["05:07", "06:34", "12:09", "15:20", "17:44", "19:02"],
  },
  {
    city: "Sharjah",
    location: { latitude: 25.3622222, longitude: 55.3911111, elevation: 50 },
    offset: 4,
    method: "uae",
    expected: ["05:34", "06:49", "12:35", "15:48", "18:15", "19:30"],
  },
  {
    city: "Abu Dhabi",
    location: { latitude: 24.4539, longitude: 54.3773, countryCode: "AE" },
    offset: 4,
    method: "uae",
    expected: ["05:38", "06:52", "12:39", "15:53", "18:21", "19:35"],
  },
  {
    city: "Tunis",
    location: { latitude: 36.8065, longitude: 10.1686, countryCode: "TN" },
    offset: 1,
    method: "tunisia",
    expected: ["05:39", "07:06", "12:40", "15:35", "18:03", "19:28"],
  },
  {
    city: "Oran",
    location: { latitude: 35.6969, longitude: -0.6331, countryCode: "DZ" },
    offset: 1,
    method: "algeria",
    expected: ["06:24", "07:50", "13:17", "16:23", "18:51", "20:07"],
  },
  {
    city: "Kuwait",
    location: { latitude: 29.3759, longitude: 47.9774, countryCode: "KW" },
    offset: 3,
    method: "kuwait",
    expected: ["05:07", "06:27", "12:02", "15:13", "17:38", "18:55"],
  },
  {
    city: "Casablanca",
    location: { latitude: 33.5731, longitude: -7.5898, countryCode: "MA" },
    offset: 1,
    method: "morocco",
    expected: ["06:45", "08:11", "13:49", "16:51", "19:19", "20:34"],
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

test("uses the preceding UTC solar date for Kiritimati's selected civil day", () => {
  const times = calculatePrayerHours(REFERENCE_DAY, { latitude: 1.8721, longitude: -157.397 }, {
    timeZone: "Pacific/Kiritimati",
  });
  assert.equal(Math.round(times.fajr * 60), -508);
  assert.deepEqual(PRAYER_EVENTS.map(name => localClockText(times[name], 14)), [
    "05:32", "06:42", "12:45", "16:03", "18:45", "19:52",
  ]);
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

test("applies twilight limits and uses the nearest latitude with a sunset during polar day", () => {
  const date = { year: 2026, month: 6, day: 21 };
  const stockholm = { latitude: 59.3293, longitude: 18.0686 };
  const direct = calculatePrayerHours(date, stockholm);
  const estimated = calculatePrayerHours(date, stockholm, { highLatitude: "oneSeventhNight" });
  assert.equal(direct.fajr, null);
  assert.equal(direct.isha, null);
  assert.ok(estimated.fajr < estimated.sunrise);
  assert.ok(estimated.isha > estimated.maghrib);
  assert.equal(estimated.sunrise, direct.sunrise);

  const tromso = { latitude: 69.6492, longitude: 18.9553 };
  const polarDay = calculatePrayerHours(date, tromso);
  for (const name of ["sunrise", "maghrib", "fajr", "isha"]) assert.equal(polarDay[name], null);
  const fallback = calculatePrayerHours(date, tromso, { highLatitude: "angleBased" });
  assert.deepEqual(PRAYER_EVENTS.map(name => Math.round(fallback[name] * 60)), [-51, -15, 647, 941, 1307, 1341]);
});

test("offers local method profiles and reports invalid calendar data as unavailable", () => {
  for (const method of ["uae", "sharjah", "ummAlQura", "oman", "bahrain", "banuri"]) {
    assert.ok(PRAYER_METHODS.includes(method));
  }
  const invalid = calculatePrayerHours({ year: 2026, month: 2, day: 29 }, {
    latitude: 24.45, longitude: 54.65,
  });
  assert.deepEqual(invalid, Object.fromEntries(PRAYER_EVENTS.map(event => [event, null])));
});
