import assert from "node:assert/strict";
import test from "node:test";
import { projectPrayerAlarmInstants } from "../../app/js/alarm/prayer-relative.js";
import { normalizeAlarmRecord } from "../../app/js/alarm/records.js";
import { createAlarmTiming } from "../../app/js/alarm/timing.js";
import { getCity } from "../../app/js/prayer/cities.js";
import { createPrayerSchedule } from "../../app/js/prayer/schedule.js";

const MINUTE_MS = 60_000;
const baseAlarm = { id: "alarm-test", enabled: true, repeat: "prayer", prayer: "fajr", prayerOffset: -20 };
const snapshot = instantMs => ({ instantMs, effectiveTimeZone: "America/New_York" });
const event = (name, instantMs) => ({ name, instantMs });

test("relative alarm records keep signed offsets while old fixed alarms keep their shape", () => {
  const relative = normalizeAlarmRecord({ ...baseAlarm, prayerOffset: -120, time: "08:10" });
  assert.equal(relative.enabled, true);
  assert.equal(relative.prayer, "fajr");
  assert.equal(relative.prayerOffset, -120);
  assert.equal(relative.time, "08:10");
  assert.equal(normalizeAlarmRecord({ ...relative, prayerOffset: 120 }).prayerOffset, 120);

  for (const prayerOffset of [121, -121, 1.5, "-20", null, undefined]) {
    const invalid = normalizeAlarmRecord({ ...baseAlarm, prayerOffset });
    assert.equal(invalid.enabled, false);
    assert.equal(invalid.prayerOffset, 0);
  }
  assert.equal(normalizeAlarmRecord({ ...baseAlarm, prayer: "sunrise" }).enabled, false);
  const fixed = normalizeAlarmRecord({ ...baseAlarm, repeat: "daily" });
  assert.equal(fixed.enabled, true);
  assert.equal(Object.hasOwn(fixed, "prayer"), false);
  assert.equal(Object.hasOwn(fixed, "prayerOffset"), false);
});

test("relative projection crosses midnight, drops invalid events, and sorts unique instants", () => {
  const first = Date.parse("2027-03-02T00:15:00Z");
  const second = Date.parse("2027-03-03T00:14:00Z");
  const events = [
    event("fajr", second), event("fajr", first), event("fajr", first), event("fajr", first + 1),
    event("dhuhr", first), event("fajr", String(first)), null,
  ];
  assert.deepEqual(projectPrayerAlarmInstants(baseAlarm, events), [
    Date.parse("2027-03-01T23:55:00Z"), Date.parse("2027-03-02T23:54:00Z"),
  ]);
  assert.deepEqual(projectPrayerAlarmInstants({ ...baseAlarm, prayerOffset: 20 }, events), [
    Date.parse("2027-03-02T00:35:00Z"), Date.parse("2027-03-03T00:34:00Z"),
  ]);
  assert.deepEqual(projectPrayerAlarmInstants({ ...baseAlarm, enabled: false }, events), []);
  assert.deepEqual(projectPrayerAlarmInstants({ ...baseAlarm, prayerOffset: 121 }, events), []);
  assert.deepEqual(projectPrayerAlarmInstants(baseAlarm, null), []);
});

test("the relative reminder offsets the adjusted prayer time and ignores calendar previews", () => {
  const dateMs = Date.parse("2027-03-02T00:00:00Z");
  const position = getCity("292672");
  const project = createPrayerSchedule();
  const preferences = { locale: "en-US", numberingSystem: "latn", hourCycle: "h23", alarms: [baseAlarm] };
  const baseline = project(dateMs, position, preferences);
  const adjustedPreferences = { ...preferences, prayerAdjustments: { fajr: 12 } };
  const live = project(dateMs, position, adjustedPreferences);
  const nextBaseline = baseline.prayerEvents.find(({ name, instantMs }) => name === "fajr" && instantMs > dateMs);
  const nextAdjusted = projectPrayerAlarmInstants(baseAlarm, live.prayerEvents).find(instant => instant > dateMs);
  assert.equal(nextAdjusted, nextBaseline.instantMs - 8 * MINUTE_MS);

  const preview = project(dateMs, position, adjustedPreferences, { year: 2027, month: 4, day: 2 });
  assert.deepEqual(projectPrayerAlarmInstants(baseAlarm, preview.prayerEvents), []);
  assert.equal(project(dateMs, position, adjustedPreferences).prayerEvents, live.prayerEvents);
});

test("foreground timing fires once at the scheduled instant and retains the receipt after reload", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const timing = createAlarmTiming({ storage, alarmId: baseAlarm.id });
  const first = Date.parse("2027-03-01T23:55:00Z");
  const second = Date.parse("2027-03-02T23:54:00Z");
  const instants = [first, second];
  const due = (clock, now) => clock.isDue(snapshot(now), baseAlarm, true, instants);
  assert.equal(due(timing, first - MINUTE_MS), false);
  assert.equal(due(timing, first), true);
  assert.equal(due(timing, first + 5_000), false);
  assert.deepEqual([...values.values()], [`prayer:${first}`]);

  const reloaded = createAlarmTiming({ storage, alarmId: baseAlarm.id });
  assert.equal(due(reloaded, first - 500), false);
  assert.equal(due(reloaded, first + 1_000), false);
  assert.equal(due(reloaded, second - 500), false);
  assert.equal(due(reloaded, second), true);
});

test("changing the schedule, losing location, or resuming in a due minute does not play a late alarm", () => {
  const timing = createAlarmTiming();
  const due = Date.parse("2027-03-02T01:30:00Z");
  const check = (now, instants, alarm = baseAlarm) => timing.isDue(snapshot(now), alarm, true, instants);
  assert.equal(check(due - 10, [due + MINUTE_MS]), false);
  assert.equal(check(due, [due]), false);
  assert.equal(check(due + MINUTE_MS - 10, [due + MINUTE_MS]), false);
  assert.equal(check(due + MINUTE_MS - 5, []), false);
  assert.equal(check(due + MINUTE_MS, [due + MINUTE_MS]), false);
  const later = due + 2 * MINUTE_MS;
  assert.equal(check(later - 10, [later]), false);
  assert.equal(check(later, [later], { ...baseAlarm, prayerOffset: 5 }), false);
  assert.equal(check(later + MINUTE_MS - 10, [later + MINUTE_MS]), false);
  timing.suspend();
  assert.equal(check(later + MINUTE_MS, [later + MINUTE_MS]), false);
});
