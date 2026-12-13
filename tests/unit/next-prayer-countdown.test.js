import assert from "node:assert/strict";
import test from "node:test";
import { projectNextPrayerCountdown } from "../../app/js/prayer/next-prayer-countdown.js";
import { createPrayerSchedule } from "../../app/js/prayer/schedule.js";

test("rounds up partial minutes without showing zero before the prayer starts", () => {
  const fajr = Object.freeze({ name: "fajr", instantMs: Date.parse("2026-02-18T01:34:00Z") });
  const dhuhr = Object.freeze({ name: "dhuhr", instantMs: Date.parse("2026-02-18T08:36:00Z") });
  const events = Object.freeze([dhuhr, fajr]);
  const cases = [
    [fajr.instantMs - 60_000 * 60, { ...fajr, hours: 1, minutes: 0 }],
    [fajr.instantMs - 60_000 * 60 + 1, { ...fajr, hours: 1, minutes: 0 }],
    [fajr.instantMs - 60_000 * 59, { ...fajr, hours: 0, minutes: 59 }],
    [fajr.instantMs - 1, { ...fajr, hours: 0, minutes: 1 }],
    [fajr.instantMs, { ...dhuhr, hours: 7, minutes: 2 }],
  ];
  for (const [instantMs, expected] of cases) {
    assert.deepEqual(projectNextPrayerCountdown(instantMs, events), expected);
  }
});

test("uses the live site schedule and finds the same next Fajr on both sides of midnight", () => {
  const projectSchedule = createPrayerSchedule({ resolveTimeZone: () => "America/Los_Angeles" });
  const dubai = { latitude: 25.2048, longitude: 55.2708, elevation: 20, timeZone: "Asia/Dubai" };
  const preferences = { locale: "en-GB", numberingSystem: "latn", hourCycle: "h23" };
  const midnight = Date.parse("2026-02-18T20:00:00Z");
  const fajr = { name: "fajr", instantMs: Date.parse("2026-02-19T01:33:00Z") };
  for (const [now, minutes] of [[midnight - 1, 34], [midnight, 33]]) {
    assert.deepEqual(projectNextPrayerCountdown(now, projectSchedule(now, dubai, preferences).adhanEvents), {
      ...fajr,
      hours: 5,
      minutes,
    });
  }
  const preview = projectSchedule(midnight, dubai, preferences, { year: 2026, month: 6, day: 3 });
  assert.equal(projectNextPrayerCountdown(midnight, preview.adhanEvents), null);
});

test("computes elapsed UTC hours across a daylight-saving change without a 24-hour wrap", () => {
  const now = Date.parse("2026-03-08T01:30:00-05:00");
  const timeAfterChange = { name: "fajr", instantMs: Date.parse("2026-03-08T03:30:00-04:00") };
  assert.deepEqual(projectNextPrayerCountdown(now, [timeAfterChange]), { ...timeAfterChange, hours: 1, minutes: 0 });
  const distant = { name: "fajr", instantMs: now + (25 * 60 + 1) * 60_000 };
  assert.deepEqual(projectNextPrayerCountdown(now, [distant]), { ...distant, hours: 25, minutes: 1 });
});

test("skips sunrise, malformed events and elapsed prayers; reports a missing countdown", () => {
  const now = Date.parse("2026-02-18T09:00:00Z");
  const events = [
    { name: "dhuhr", instantMs: now - 60_000 },
    { name: "sunrise", instantMs: now + 60_000 },
    { name: "asr", instantMs: Infinity },
    { name: "maghrib", instantMs: String(now + 60_000) },
    null,
  ];
  assert.equal(projectNextPrayerCountdown(now, events), null);
  assert.equal(projectNextPrayerCountdown(NaN, events), null);
  assert.equal(projectNextPrayerCountdown(now), null);
  const next = { name: "isha", instantMs: now + 180_000 };
  assert.deepEqual(projectNextPrayerCountdown(now, [...events, next]), { ...next, hours: 0, minutes: 3 });
});
