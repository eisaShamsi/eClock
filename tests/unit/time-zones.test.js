import assert from "node:assert/strict";
import test from "node:test";
import { createClockProjector } from "../../app/js/clock/format.js";
import { CLOCK_TIME_ZONES, getSelectableTimeZones } from "../../app/js/clock/time-zones.js";
import { createPreferences, PREFERENCES_KEY } from "../../app/js/settings/preferences.js";

function timeFields(snapshot) {
  const hour = snapshot.timeParts.find(part => part.type === "hour").value;
  const minute = snapshot.timeParts.find(part => part.type === "minute").value;
  return { hour, minute };
}

const projectClock = createClockProjector({ resolveDeviceZone: () => "America/Los_Angeles" });

function projectIn(isoDate, timeZoneChoice) {
  return projectClock(Date.parse(isoDate), {
    locale: "en-US",
    numberingSystem: "latn",
    hourCycle: "h23",
    showSeconds: false,
    timeZoneChoice,
  });
}

test("T-CLK-003 offers a worldwide location catalog and retains the previous zone IDs", () => {
  const selectable = getSelectableTimeZones();
  assert.deepEqual(CLOCK_TIME_ZONES.slice(0, 2), ["device", "UTC"]);
  assert.deepEqual(selectable.slice(0, 2), ["device", "UTC"]);
  assert.equal(new Set(CLOCK_TIME_ZONES).size, CLOCK_TIME_ZONES.length);
  assert.equal(new Set(selectable).size, selectable.length);
  assert.ok(CLOCK_TIME_ZONES.length > 350);

  for (const zone of [
    "Africa/Nairobi",
    "America/Argentina/Buenos_Aires",
    "America/New_York",
    "America/St_Johns",
    "Antarctica/Troll",
    "Asia/Dubai",
    "Asia/Kathmandu",
    "Atlantic/Azores",
    "Australia/Adelaide",
    "Europe/Paris",
    "Indian/Maldives",
    "Pacific/Chatham",
  ]) {
    assert.ok(CLOCK_TIME_ZONES.includes(zone), zone);
    assert.ok(selectable.includes(zone), zone);
  }

  for (const zone of selectable.slice(2)) {
    assert.ok(CLOCK_TIME_ZONES.includes(zone), zone);
    assert.doesNotThrow(() => new Intl.DateTimeFormat("en", { timeZone: zone }), zone);
  }
});

test("T-CLK-003 filters a catalog zone that the current runtime cannot format", async t => {
  const DateTimeFormat = Intl.DateTimeFormat;
  t.mock.method(Intl, "DateTimeFormat", class extends DateTimeFormat {
    constructor(locale, options) {
      if (options?.timeZone === "Europe/Paris") throw new RangeError("Unsupported time zone");
      super(locale, options);
    }
  });

  const legacy = await import("../../app/js/clock/time-zones.js?legacy-runtime");
  assert.ok(legacy.CLOCK_TIME_ZONES.includes("Europe/Paris"));
  assert.ok(!legacy.getSelectableTimeZones().includes("Europe/Paris"));
  assert.ok(legacy.getSelectableTimeZones().includes("America/New_York"));

  const storedParis = new Map([
    [PREFERENCES_KEY, JSON.stringify({ schemaVersion: 1, clock: { timeZoneChoice: "Europe/Paris" } })],
  ]);
  const restored = createPreferences({ getItem: key => storedParis.get(key) });
  assert.equal(restored.preferences.timeZoneChoice, "Europe/Paris");
  const legacyProject = createClockProjector({ resolveDeviceZone: () => "UTC" });
  const snapshot = legacyProject(Date.parse("2026-01-01T00:00:00Z"), {
    ...restored.preferences,
    locale: "en-US",
  });
  assert.equal(snapshot.timeZoneFallback, true);
  assert.equal(snapshot.effectiveTimeZone, "UTC");
});

test("T-CLK-003 persists newly selectable zones and normalizes unknown IDs independently", () => {
  const entries = new Map();
  const storage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  const settings = createPreferences(storage);
  settings.update("numberingSystem", "latn");
  settings.update("calendarSystem", "hijri");

  for (const zone of ["Europe/Paris", "America/St_Johns", "Asia/Dubai", "Asia/Kathmandu", "UTC"]) {
    settings.update("timeZoneChoice", zone);
    const restored = createPreferences(storage).preferences;
    assert.equal(restored.timeZoneChoice, zone);
    assert.equal(restored.numberingSystem, "latn");
    assert.equal(restored.calendarSystem, "hijri");
  }

  settings.update("timeZoneChoice", "Europe/Not_A_Zone");
  assert.equal(createPreferences(storage).preferences.timeZoneChoice, "device");
});

test("T-CLK-003 projects both daylight-saving transitions in Paris", () => {
  const cases = [
    ["2026-03-29T00:59:59Z", "01", "59", 3, 29],
    ["2026-03-29T01:00:00Z", "03", "00", 3, 29],
    ["2026-10-25T00:59:59Z", "02", "59", 10, 25],
    ["2026-10-25T01:00:00Z", "02", "00", 10, 25],
  ];

  for (const [isoDate, hour, minute, month, day] of cases) {
    const snapshot = projectIn(isoDate, "Europe/Paris");
    assert.equal(snapshot.effectiveTimeZone, "Europe/Paris");
    assert.equal(snapshot.timeZoneFallback, false);
    assert.deepEqual(timeFields(snapshot), { hour, minute }, isoDate);
    assert.deepEqual(snapshot.gregorianDate, { year: 2026, month, day }, isoDate);
  }
});

test("T-CLK-003 crosses a civil year boundary at the half-hour offset in Newfoundland", () => {
  const before = projectIn("2026-01-01T03:29:59Z", "America/St_Johns");
  const after = projectIn("2026-01-01T03:30:00Z", "America/St_Johns");

  assert.equal(after.timeZoneFallback, false);
  assert.deepEqual(timeFields(before), { hour: "23", minute: "59" });
  assert.deepEqual(before.gregorianDate, { year: 2025, month: 12, day: 31 });
  assert.deepEqual(timeFields(after), { hour: "00", minute: "00" });
  assert.deepEqual(after.gregorianDate, { year: 2026, month: 1, day: 1 });
});
