import assert from "node:assert/strict";
import test from "node:test";
import { calculateSolarEvents } from "../../app/js/astronomy/sun.js";
import { createNightThemeSchedule, isNightThemeTime } from "../../app/js/settings/night-theme.js";

const FIXED = { nightThemeEnabled: true, nightThemeMode: "fixed", nightThemeStart: "22:00", nightThemeEnd: "06:00" };
const SOLAR = { ...FIXED, nightThemeMode: "solar" };
const SHARJAH = { latitude: 25.33737, longitude: 55.41206, timeZone: "Asia/Dubai" };

test("night-theme times accept only complete 24-hour values", () => {
  for (const value of ["00:00", "06:00", "22:00", "23:59"]) assert.equal(isNightThemeTime(value), true);
  for (const value of ["2:00", "22:60", "24:00", "00:00\n", "٢٢:٠٠", "", 2200, null]) {
    assert.equal(isNightThemeTime(value), false);
  }
});

test("a fixed night follows the clock zone and includes its start through local midnight", () => {
  const active = createNightThemeSchedule();
  const inDubai = instant => active(Date.parse(instant), "Asia/Dubai", null, FIXED);
  assert.equal(inDubai("2026-12-25T17:59:59.999Z"), false);
  assert.equal(inDubai("2026-12-25T18:00:00.000Z"), true);
  assert.equal(inDubai("2026-12-25T20:00:00.000Z"), true);
  assert.equal(inDubai("2026-12-26T01:59:59.999Z"), true);
  assert.equal(inDubai("2026-12-26T02:00:00.000Z"), false);
  assert.equal(active(Date.parse("2026-12-25T18:00:00Z"), "UTC", SHARJAH, FIXED), false);
  assert.equal(active(new Date(2026, 11, 25, 22).getTime(), "device", null, FIXED), true);
});

test("fixed intervals within one day, disabled settings, and equal times are handled without a location", () => {
  const active = createNightThemeSchedule();
  const at = (time, extra) => active(Date.parse(time), "UTC", null, { ...FIXED, ...extra });
  const daytime = { nightThemeStart: "12:00", nightThemeEnd: "14:00" };
  assert.equal(at("2026-12-25T12:00:00Z", daytime), true);
  assert.equal(at("2026-12-25T14:00:00Z", daytime), false);
  assert.equal(at("2026-12-25T22:00:00Z", { nightThemeEnd: "22:00" }), false);
  assert.equal(at("2026-12-25T22:00:00Z", { nightThemeEnabled: false }), false);
  assert.equal(at("2026-12-25T22:00:00Z", { nightThemeEnd: "24:00" }), false);
  assert.equal(active(Infinity, "UTC", null, FIXED), false);
  assert.equal(active(Date.parse("2026-12-25T22:00:00Z"), "Invalid/Zone", null, FIXED), false);
});

test("fixed scheduling observes skipped and repeated wall times when DST changes", () => {
  const active = createNightThemeSchedule();
  const at = (utc, start, end) => active(Date.parse(utc), "America/New_York", null, {
    ...FIXED, nightThemeStart: start, nightThemeEnd: end,
  });
  assert.equal(at("2026-03-08T06:59:59.999Z", "02:30", "04:00"), false);
  assert.equal(at("2026-03-08T07:00:00Z", "02:30", "04:00"), true);
  assert.equal(at("2026-03-08T08:00:00Z", "02:30", "04:00"), false);
  for (const hour of ["05", "06"]) {
    assert.equal(at(`2026-11-01T${hour}:30:00Z`, "01:30", "01:45"), true);
    assert.equal(at(`2026-11-01T${hour}:45:00Z`, "01:30", "01:45"), false);
  }
});

test("solar scheduling switches on sunset and sunrise in the selected city's local day", () => {
  const active = createNightThemeSchedule();
  const localDate = { year: 2026, month: 12, day: 12 };
  const city = { latitude: 1.8721, longitude: -157.4278, timeZone: "Pacific/Kiritimati" };
  const { sunrise, sunset } = calculateSolarEvents(localDate, city);
  assert.equal(new Date(sunrise).getUTCDate(), 11);
  assert.equal(new Date(sunset).getUTCDate(), 12);
  assert.equal(active(sunrise - 1, "America/New_York", city, SOLAR), true);
  assert.equal(active(sunrise, "America/New_York", city, SOLAR), false);
  assert.equal(active(sunset - 1, "UTC", city, SOLAR), false);
  assert.equal(active(sunset, "UTC", city, SOLAR), true);
  assert.equal(active(Date.parse("2026-12-12T12:00:00Z"), "UTC", city, SOLAR), true);
});

test("solar mode can use a GPS fix and stays inactive when crossings are unavailable", () => {
  const active = createNightThemeSchedule({ resolveTimeZone: () => "Asia/Dubai" });
  const { latitude, longitude } = SHARJAH;
  const gpsFix = { latitude, longitude };
  const at = position => active(Date.parse("2026-06-21T20:00:00Z"), "UTC", position, SOLAR);
  assert.equal(at(gpsFix), true);
  assert.equal(at(SHARJAH), true);
  assert.equal(at({ latitude: 69.6492, longitude: 18.9553, timeZone: "Europe/Oslo" }), false);
  assert.equal(at({ latitude: 92, longitude }), false);
  assert.equal(at(null), false);
  assert.equal(at({ ...gpsFix, timeZone: "Invalid/Zone" }), false);
});
