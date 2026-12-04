import assert from "node:assert/strict";
import test from "node:test";
import { createClockProjector } from "../../app/js/clock/format.js";

const basePreferences = {
  locale: "en-US",
  hourCycle: "h23",
  showSeconds: false,
  timeZoneChoice: "UTC",
  numberingSystem: "latn",
};

const projectClock = createClockProjector({ resolveDeviceZone: () => "America/Los_Angeles" });

function at(isoDate, preferences = {}) {
  return projectClock(Date.parse(isoDate), { ...basePreferences, ...preferences });
}

function timeFields(snapshot) {
  return Object.fromEntries(
    snapshot.timeParts
      .filter(part => part.type !== "literal")
      .map(({ type, value }) => [type, value]),
  );
}

test("T-CLK-001 displays midnight, noon, and late evening in each hour cycle", () => {
  const cases = [
    ["00:00", "00", "12", "00", "AM"],
    ["12:00", "12", "12", "00", "PM"],
    ["23:59", "23", "11", "59", "PM"],
  ];

  for (const [utcTime, hour24, hour12, minute, dayPeriod] of cases) {
    const isoDate = `2026-01-02T${utcTime}:00Z`;
    const hour24Snapshot = at(isoDate);
    const hour12Snapshot = at(isoDate, { hourCycle: "h12" });

    assert.deepEqual(timeFields(hour24Snapshot), { hour: hour24, minute });
    assert.deepEqual(timeFields(hour12Snapshot), { hour: hour12, minute, dayPeriod });
    assert.equal(hour24Snapshot.timeParts.map(({ value }) => value).join(""), hour24 + minute);
    assert.equal(hour12Snapshot.instantMs, hour24Snapshot.instantMs);
    assert.equal(hour12Snapshot.effectiveTimeZone, hour24Snapshot.effectiveTimeZone);
    assert.deepEqual(hour12Snapshot.gregorianDate, hour24Snapshot.gregorianDate);
  }
});

test("T-CLK-002 adds and removes seconds at the same instant and across a minute boundary", () => {
  const beforeRollover = "2026-01-02T14:34:59Z";
  const afterRollover = "2026-01-02T14:35:00Z";
  const hidden = at(beforeRollover);
  const shown = at(beforeRollover, { showSeconds: true });

  assert.equal(hidden.timeParts.map(part => part.value).join(""), "1434");
  assert.equal(shown.timeParts.map(part => part.value).join(""), "1434\u202f59");
  assert.deepEqual(timeFields(shown), { hour: "14", minute: "34", second: "59" });
  assert.equal(shown.instantMs, hidden.instantMs);
  assert.equal(hidden.localSecond, 59);
  assert.equal(shown.localSecond, 59);
  assert.deepEqual(timeFields(at(afterRollover)), { hour: "14", minute: "35" });
  assert.deepEqual(timeFields(at(afterRollover, { showSeconds: true })), {
    hour: "14", minute: "35", second: "00",
  });
});

test("T-CLK-001 retains leading zeros and uses colons only in the 12-hour display", () => {
  const midnight = "2026-01-02T00:05:09Z";
  const readout = (preferences) => at(midnight, preferences).timeParts.map(({ value }) => value).join("");

  for (const [numberingSystem, compact, seconds, twelveHour] of [
    ["latn", "0005", "09", "12:05:09"],
    ["arab", "٠٠٠٥", "٠٩", "١٢:٠٥:٠٩"],
  ]) {
    const preferences = { locale: "ar-AE", numberingSystem };
    assert.equal(readout(preferences), compact);
    assert.equal(readout({ ...preferences, showSeconds: true }), `${compact}\u202f${seconds}`);
    assert.ok(readout({ ...preferences, hourCycle: "h12", showSeconds: true }).includes(twelveHour));
  }
});

test("T-CLK-003 applies both New York daylight-saving transitions", () => {
  const cases = [
    ["2026-03-08T06:59:59Z", "01", "59", 3, 8],
    ["2026-03-08T07:00:00Z", "03", "00", 3, 8],
    ["2026-11-01T05:59:59Z", "01", "59", 11, 1],
    ["2026-11-01T06:00:00Z", "01", "00", 11, 1],
  ];

  for (const [isoDate, hour, minute, month, day] of cases) {
    const snapshot = at(isoDate, { timeZoneChoice: "America/New_York" });

    assert.deepEqual(timeFields(snapshot), { hour, minute }, isoDate);
    assert.deepEqual(snapshot.gregorianDate, { year: 2026, month, day }, isoDate);
    assert.equal(snapshot.effectiveTimeZone, "America/New_York");
    assert.equal(snapshot.timeZoneFallback, false);
  }
});

test("T-CLK-003 uses the same selected zone for time and date at midnight", () => {
  const beforeRollover = "2026-01-01T19:59:59Z";
  const afterRollover = "2026-01-01T20:00:00Z";
  const beforeDubai = at(beforeRollover, { timeZoneChoice: "Asia/Dubai" });
  const afterDubai = at(afterRollover, { timeZoneChoice: "Asia/Dubai" });
  const afterDevice = at(afterRollover, { timeZoneChoice: "device" });

  assert.deepEqual(timeFields(beforeDubai), { hour: "23", minute: "59" });
  assert.deepEqual(beforeDubai.gregorianDate, { year: 2026, month: 1, day: 1 });
  assert.deepEqual(timeFields(afterDubai), { hour: "00", minute: "00" });
  assert.deepEqual(afterDubai.gregorianDate, { year: 2026, month: 1, day: 2 });
  assert.deepEqual(timeFields(afterDevice), { hour: "12", minute: "00" });
  assert.deepEqual(afterDevice.gregorianDate, { year: 2026, month: 1, day: 1 });
  assert.equal(afterDubai.instantMs, afterDevice.instantMs);
});

test("the clock projects the selected-zone weekday and both date formats in the active locale", () => {
  const isoDate = "2026-02-17T20:05:00Z";
  const instant = Date.parse(isoDate);
  const timeZone = "Asia/Dubai";
  for (const [locale, numberingSystem] of [["ar-AE", "arab"], ["en-US", "latn"], ["zh-CN", "latn"]]) {
    const snapshot = at(isoDate, { locale, numberingSystem, timeZoneChoice: "abu-dhabi" });
    const context = { calendar: "gregory", numberingSystem, timeZone };
    const dateFields = { ...context, year: "numeric", month: "long", day: "numeric" };
    assert.equal(snapshot.weekdayText, new Intl.DateTimeFormat(locale, { ...context, weekday: "long" }).format(instant));
    assert.equal(snapshot.dateOnlyText, new Intl.DateTimeFormat(locale, dateFields).format(instant));
    assert.equal(snapshot.dateText, new Intl.DateTimeFormat(locale, { ...dateFields, weekday: "long" }).format(instant));
  }
});

test("T-CLK-003 supports a fractional UTC offset", () => {
  const snapshot = at("2026-01-02T00:00:00Z", { timeZoneChoice: "Asia/Kathmandu" });

  assert.deepEqual(timeFields(snapshot), { hour: "05", minute: "45" });
  assert.deepEqual(snapshot.gregorianDate, { year: 2026, month: 1, day: 2 });
  assert.equal(snapshot.timeZoneFallback, false);
});

test("T-CLK-003 reports an unsupported selected zone and projects the device zone instead", () => {
  const isoDate = "2026-01-01T20:00:00Z";
  const unsupported = at(isoDate, { timeZoneChoice: "Invalid/Zone" });
  const device = at(isoDate, { timeZoneChoice: "device" });

  assert.equal(unsupported.timeZoneFallback, true);
  assert.equal(device.timeZoneFallback, false);
  assert.equal(device.effectiveTimeZone, "America/Los_Angeles");
  assert.equal(unsupported.effectiveTimeZone, device.effectiveTimeZone);
  assert.deepEqual(unsupported.gregorianDate, device.gregorianDate);
  assert.deepEqual(unsupported.timeParts, device.timeParts);
});

test("T-CLK-003 recalculates the device zone on later clock samples", () => {
  let deviceZone = "America/Los_Angeles";
  const projectInDeviceZone = createClockProjector({ resolveDeviceZone: () => deviceZone });
  const preferences = { ...basePreferences, timeZoneChoice: "device" };
  const instantMs = Date.parse("2026-01-01T20:00:00Z");
  const before = projectInDeviceZone(instantMs, preferences);

  deviceZone = "Asia/Dubai";
  const after = projectInDeviceZone(instantMs + 60_000, preferences);

  assert.equal(before.effectiveTimeZone, "America/Los_Angeles");
  assert.equal(after.effectiveTimeZone, "Asia/Dubai");
  assert.deepEqual(timeFields(after), { hour: "00", minute: "01" });
  assert.deepEqual(after.gregorianDate, { year: 2026, month: 1, day: 2 });
});

test("T-CLK-003 still uses local device time when its zone identifier is unavailable", () => {
  const projectInDeviceZone = createClockProjector({ resolveDeviceZone: () => undefined });
  const sample = new Date("2026-01-02T14:34:59Z");
  const snapshot = projectInDeviceZone(sample.valueOf(), {
    ...basePreferences, timeZoneChoice: "device", showSeconds: true,
  });

  assert.equal(snapshot.effectiveTimeZone, "device");
  assert.equal(snapshot.timeZoneFallback, false);
  assert.deepEqual(snapshot.gregorianDate, {
    year: sample.getFullYear(), month: sample.getMonth() + 1, day: sample.getDate(),
  });
  assert.deepEqual(timeFields(snapshot), {
    hour: String(sample.getHours()).padStart(2, "0"),
    minute: String(sample.getMinutes()).padStart(2, "0"),
    second: String(sample.getSeconds()).padStart(2, "0"),
  });
});

test("T-UI-004 formats Arabic and English clock readouts with either digit set", () => {
  const isoDate = "2026-01-02T14:34:56Z";

  for (const locale of ["ar", "en-US"]) {
    const arab = at(isoDate, { locale, numberingSystem: "arab", showSeconds: true });
    const latn = at(isoDate, { locale, numberingSystem: "latn", showSeconds: true });

    assert.deepEqual(timeFields(arab), { hour: "١٤", minute: "٣٤", second: "٥٦" }, locale);
    assert.deepEqual(timeFields(latn), { hour: "14", minute: "34", second: "56" }, locale);
    assert.match(arab.dateText, /[٠-٩]/u, locale);
    assert.doesNotMatch(arab.dateText, /[0-9]/u, locale);
    assert.match(latn.dateText, /[0-9]/u, locale);
    assert.doesNotMatch(latn.dateText, /[٠-٩]/u, locale);
    assert.equal(arab.instantMs, latn.instantMs);
    assert.equal(arab.effectiveTimeZone, latn.effectiveTimeZone);
    assert.deepEqual(arab.gregorianDate, latn.gregorianDate);
  }
});
