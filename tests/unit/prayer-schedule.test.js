import assert from "node:assert/strict";
import test from "node:test";
import { createPrayerSchedule } from "../../app/js/prayer/schedule.js";

const preferences = { locale: "en-GB", numberingSystem: "latn", hourCycle: "h23" };

function minuteOfDay(time) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

test("the UAE profile agrees within a minute with the published Dubai sample", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "Asia/Dubai" });
  const dubai = { latitude: 25.2048, longitude: 55.2708, elevation: 20 };
  // IACAD Dubai Ramadan 2026 calendar, 18 February, page 3. Imsak is a separate event.
  // https://iacad.gov.ae/assets/b4d53ecb/ramadan-in-dubai-2026-ad-1447-ah.aspx#page=3
  const reference = { fajr: "05:34", sunrise: "06:48", dhuhr: "12:36", asr: "15:50", maghrib: "18:18", isha: "19:32" };
  const times = project(Date.parse("2026-02-18T08:00:00Z"), dubai, preferences);
  for (const [event, expected] of Object.entries(reference)) {
    assert.ok(Math.abs(minuteOfDay(times[event]) - minuteOfDay(expected)) <= 1, event);
  }
});

test("the offset at each prayer instant applies on a daylight-saving transition day", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "America/New_York" });
  const newYork = { latitude: 40.7128, longitude: -74.006 };
  const beforeTransition = project(Date.parse("2026-03-08T05:00:00Z"), newYork, preferences);
  const afterTransition = project(Date.parse("2026-03-08T14:00:00Z"), newYork, preferences);

  assert.equal(beforeTransition.fajr, "05:48");
  assert.equal(beforeTransition.isha, "20:20");
  assert.equal(afterTransition, beforeTransition);
  assert.equal(project(Date.parse("2026-03-08T14:00:00Z"), null, preferences), null);
});
