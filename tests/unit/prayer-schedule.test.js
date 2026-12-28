import assert from "node:assert/strict";
import test from "node:test";
import { createBundledAdhanSchedule } from "../../app/js/prayer/bundled-adhan-schedule.js";
import { getCity } from "../../app/js/prayer/cities.js";
import { projectNextPrayerCountdown } from "../../app/js/prayer/next-prayer-countdown.js";
import { createPrayerSchedule } from "../../app/js/prayer/schedule.js";

const preferences = { locale: "en-GB", numberingSystem: "latn", hourCycle: "h23" };

function minuteOfDay(time) {
  const digits = time.replace(":", "");
  return Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2));
}

test("the UAE profile agrees within a minute with the published Dubai sample", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "Asia/Dubai" });
  const dubai = { latitude: 25.2048, longitude: 55.2708, elevation: 20 };
  // IACAD Dubai Ramadan 2026 calendar, 18 February, page 3. Imsak is a separate event.
  // https://iacad.gov.ae/assets/b4d53ecb/ramadan-in-dubai-2026-ad-1447-ah.aspx#page=3
  const reference = { fajr: "05:34", sunrise: "06:48", dhuhr: "12:36", asr: "15:50", maghrib: "18:18", isha: "19:32" };
  const { times } = project(Date.parse("2026-02-18T08:00:00Z"), dubai, preferences);
  for (const [event, expected] of Object.entries(reference)) {
    assert.ok(Math.abs(minuteOfDay(times[event]) - minuteOfDay(expected)) <= 1, event);
  }
});

test("the offset at each prayer instant applies on a daylight-saving transition day", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "America/New_York" });
  const newYork = { latitude: 40.7128, longitude: -74.006 };
  const beforeTransition = project(Date.parse("2026-03-08T05:00:00Z"), newYork, preferences);
  const afterTransition = project(Date.parse("2026-03-08T14:00:00Z"), newYork, preferences);

  assert.equal(beforeTransition.times.fajr, "0548");
  assert.equal(beforeTransition.times.isha, "2021");
  assert.equal(afterTransition, beforeTransition);
  assert.deepEqual(project(Date.parse("2026-03-08T14:00:00Z"), null, preferences), {
    times: null, active: null, adhanEvents: [], prayerEvents: [],
  });
});

test("a saved city supplies its own zone and prayer times use both clock formats", () => {
  const project = createPrayerSchedule({ resolveTimeZone() { throw new Error("expected a city zone"); } });
  const instant = Date.parse("2026-06-03T09:00:00Z");
  const abuDhabi = getCity("292968");
  const { times: compact } = project(instant, abuDhabi, { ...preferences, locale: "en-US" });
  const { times: twelveHour } = project(instant, abuDhabi, { ...preferences, locale: "en-US", hourCycle: "h12" });

  assert.ok(Object.values(compact).every((value) => /^\d{4}$/.test(value)));
  for (const [event, time] of Object.entries(compact)) {
    const hour = Number(time.slice(0, 2));
    const period = hour < 12 ? "AM" : "PM";
    assert.equal(twelveHour[event].replace(/\s+/g, " "), `${hour % 12 || 12}:${time.slice(2)} ${period}`);
  }
});

test("saved cities use the supported v5.1 regional method for their country", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "Asia/Dubai" });
  const instant = Date.parse("2027-01-01T13:00:00Z");
  const newYork = project(instant, getCity("5128581"), preferences);
  const paris = project(instant, getCity("2988507"), preferences);
  assert.deepEqual(newYork.times, { fajr: "0558", sunrise: "0719", dhuhr: "1201", asr: "1421", maghrib: "1640", isha: "1801" });
  assert.deepEqual(paris.times, { fajr: "0727", sunrise: "0842", dhuhr: "1255", asr: "1447", maghrib: "1706", isha: "1821" });
});

test("marks only the prayer's actual minute in a saved city's zone", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "America/Los_Angeles" });
  const dubai = { latitude: 25.2048, longitude: 55.2708, elevation: 20, timeZone: "Asia/Dubai" };
  const fajr = Date.parse("2026-02-18T01:34:00Z");
  const sunrise = Date.parse("2026-02-18T02:48:00Z");
  assert.equal(project(fajr - 1, dubai, preferences).active, null);
  const sample = project(fajr + 59_999, dubai, preferences);
  assert.deepEqual(sample.active, { name: "fajr", instantMs: fajr });
  assert.equal(sample.times.fajr, "0534");
  assert.deepEqual(sample.adhanEvents.filter(event => event.name === "fajr").map(event => event.instantMs), [
    Date.parse("2026-02-17T01:34:00Z"), fajr, Date.parse("2026-02-19T01:33:00Z"),
  ]);
  assert.equal(sample.adhanEvents.length, 15);
  assert.ok(sample.adhanEvents.every(event => event.name !== "sunrise"));
  assert.equal(project(fajr - 1, dubai, preferences).adhanEvents, sample.adhanEvents);
  assert.equal(project(fajr + 60_000, dubai, preferences).active, null);
  const sunriseSample = project(sunrise, dubai, preferences);
  assert.equal(sunriseSample.times.sunrise, "0648");
  assert.equal(sunriseSample.active, null);
});

test("the timetable, countdown and native adhan agree at each displayed prayer minute", async () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "America/Los_Angeles" });
  const abuDhabi = getCity("292968");
  const start = Date.parse("2026-12-21T20:00:00Z");
  const end = Date.parse("2026-12-22T20:00:00Z");
  const { times, adhanEvents } = project(start, abuDhabi, preferences);
  const display = new Intl.DateTimeFormat("en-GB", {
    timeZone: abuDhabi.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const requests = [];
  const native = createBundledAdhanSchedule(async request => {
    requests.push(request);
    return { ok: true, playing: false, failed: false };
  }, new EventTarget(), () => {});
  await native.update(adhanEvents.map(({ instantMs }) => ({ instantMs, recording: "fixture.mp3" })));
  const [{ calls }] = requests;
  const prayers = adhanEvents.filter(({ instantMs }) => instantMs >= start && instantMs < end);
  assert.deepEqual(prayers.map(({ name }) => name), ["fajr", "dhuhr", "asr", "maghrib", "isha"]);
  for (const prayer of prayers) {
    const { name, instantMs } = prayer;
    assert.equal(instantMs % 60_000, 0);
    assert.equal(display.format(instantMs).replace(":", ""), times[name]);
    assert.equal(project(instantMs - 1, abuDhabi, preferences).active, null);
    assert.equal(projectNextPrayerCountdown(instantMs - 1, adhanEvents).instantMs, instantMs);
    assert.deepEqual(project(instantMs, abuDhabi, preferences).active, prayer);
    assert.equal(project(instantMs + 60_000, abuDhabi, preferences).active, null);
    assert.ok(calls.some(call => call.instantMs === instantMs));
    assert.ok(native.manages(instantMs));
    assert.equal(native.manages(instantMs + 60_000), false);
  }
});

test("a prayer date preview uses the city's civil date independently of live Adhan", () => {
  const project = createPrayerSchedule({ resolveTimeZone: () => "America/Los_Angeles" });
  const dubai = { latitude: 25.2048, longitude: 55.2708, elevation: 20, timeZone: "Asia/Dubai" };
  const actualFajr = Date.parse("2026-02-18T01:34:00Z");
  const previewDate = { year: 2026, month: 6, day: 3 };
  const expected = project(Date.parse("2026-06-03T09:00:00Z"), dubai, preferences);
  const live = project(actualFajr, dubai, preferences);
  const preview = project(actualFajr, dubai, preferences, previewDate);

  assert.deepEqual(live.active, { name: "fajr", instantMs: actualFajr });
  assert.deepEqual(preview.times, expected.times);
  assert.notDeepEqual(preview.times, live.times);
  assert.equal(preview.active, null);
  assert.deepEqual(preview.adhanEvents, []);
  assert.equal(project(actualFajr + 30_000, dubai, preferences), live);
  assert.equal(project(actualFajr + 30_000, dubai, preferences, previewDate), preview);

  const previewToday = project(actualFajr, dubai, preferences, { year: 2026, month: 2, day: 18 });
  assert.deepEqual(previewToday.times, live.times);
  assert.equal(previewToday.active, null);
});

test("pairs an overnight adjacent-day active event with the time displayed in its tile", () => {
  const project = createPrayerSchedule();
  const reykjavik = { latitude: 64.1466, longitude: -21.9426, timeZone: "Atlantic/Reykjavik" };
  // In the v5.1 MWL calculation the 19 June sunset rounds to 00:03 UTC on 20 June.
  const lateMaghrib = Date.parse("2026-06-20T00:03:00Z");
  const before = project(lateMaghrib - 1, reykjavik, preferences);
  assert.equal(before.times.maghrib, "0004");
  assert.equal(before.active, null);
  const sample = project(lateMaghrib, reykjavik, preferences);
  assert.deepEqual(sample.active, { name: "maghrib", instantMs: lateMaghrib });
  assert.equal(sample.times.maghrib, "0003");
  const after = project(lateMaghrib + 60_000, reykjavik, preferences);
  assert.equal(after.active, null);
  assert.equal(after.times.maghrib, "0004");
});

test("Sharjah adjustments update live and preview times and share canonical instants with Adhan", () => {
  const project = createPrayerSchedule();
  const sharjah = getCity("292672");
  const instant = Date.parse("2026-12-26T08:26:00Z");
  const date = { year: 2026, month: 12, day: 26 };
  const base = project(instant, sharjah, preferences);
  const basePreview = project(instant, sharjah, preferences, date);
  assert.equal(base.method, "uae");
  assert.deepEqual(base.times, {
    fajr: "0539", sunrise: "0658", dhuhr: "1221", asr: "1517", maghrib: "1739", isha: "1858",
  });

  const prayerAdjustments = { fajr: -5, dhuhr: 7, asr: 3, maghrib: -2, isha: 5, sunrise: 30 };
  const adjusted = { ...preferences, prayerAdjustments };
  const live = project(instant, sharjah, adjusted);
  const preview = project(instant, sharjah, adjusted, date);
  const expected = { fajr: "0534", sunrise: "0658", dhuhr: "1228", asr: "1520", maghrib: "1737", isha: "1903" };
  assert.deepEqual(live.times, expected);
  assert.deepEqual(preview.times, expected);
  assert.notEqual(preview, basePreview);
  assert.equal(preview.method, "uae");
  assert.equal(preview.active, null);
  assert.deepEqual(preview.adhanEvents, []);
  assert.deepEqual(preview.prayerEvents, []);
  assert.equal(project(instant, sharjah, adjusted), live);

  const dhuhr = { name: "dhuhr", instantMs: Date.parse("2026-12-26T08:28:00Z") };
  assert.ok(live.adhanEvents.some(event => event.name === dhuhr.name && event.instantMs === dhuhr.instantMs));
  assert.ok(live.prayerEvents.some(event => event.name === dhuhr.name && event.instantMs === dhuhr.instantMs));
  assert.deepEqual(projectNextPrayerCountdown(instant, live.adhanEvents), { ...dhuhr, hours: 0, minutes: 2 });
  assert.equal(project(dhuhr.instantMs - 1, sharjah, adjusted).active, null);
  assert.deepEqual(project(dhuhr.instantMs, sharjah, adjusted).active, dhuhr);
  assert.equal(project(dhuhr.instantMs + 60_000, sharjah, adjusted).active, null);
  assert.deepEqual(project(instant, sharjah, preferences).times, base.times);
});

test("an adjusted adjacent-day prayer stays active at its new minute and collisions preserve both alarm events", () => {
  const project = createPrayerSchedule();
  const reykjavik = { latitude: 64.1466, longitude: -21.9426, timeZone: "Atlantic/Reykjavik" };
  const adjusted = { ...preferences, prayerAdjustments: { maghrib: 19, isha: -30 } };
  const instantMs = Date.parse("2026-06-20T00:22:00Z");
  const due = project(instantMs, reykjavik, adjusted);
  assert.equal(project(instantMs - 1, reykjavik, adjusted).active, null);
  assert.equal(project(Date.parse("2026-06-20T00:03:00Z"), reykjavik, adjusted).active, null);
  assert.deepEqual(due.active, { name: "maghrib", instantMs });
  assert.equal(due.times.maghrib, "0022");
  assert.deepEqual(due.prayerEvents.filter(event => event.instantMs === instantMs), [
    { name: "maghrib", instantMs }, { name: "isha", instantMs },
  ]);
  assert.deepEqual(due.adhanEvents.filter(event => event.instantMs === instantMs), [{ name: "maghrib", instantMs }]);
  assert.equal(project(instantMs + 60_000, reykjavik, adjusted).times.maghrib, "0023");
});

test("only enabled prayer-linked alarms extend the sorted event horizon", () => {
  const project = createPrayerSchedule();
  const sharjah = getCity("292672");
  const instant = Date.parse("2026-12-26T19:00:00Z");
  const ordinary = project(instant, sharjah, { ...preferences, alarms: [{ enabled: false, repeat: "prayer" }] });
  const extended = project(instant, sharjah, { ...preferences, alarms: [{ enabled: true, repeat: "prayer" }] });
  assert.equal(ordinary.prayerEvents.length, 15);
  assert.equal(extended.prayerEvents.length, 25);
  assert.deepEqual(extended.times, ordinary.times);
  assert.deepEqual(extended.adhanEvents, ordinary.adhanEvents);
  assert.equal(extended.prayerEvents.filter(event => event.name === "isha" && event.instantMs > instant).length, 3);
  assert.deepEqual(extended.prayerEvents, [...extended.prayerEvents].sort((a, b) => a.instantMs - b.instantMs));
  assert.deepEqual(project(instant, sharjah, preferences).prayerEvents, ordinary.prayerEvents);
});
