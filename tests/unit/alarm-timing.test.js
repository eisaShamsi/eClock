import assert from "node:assert/strict";
import test from "node:test";
import {
  createAlarmTiming, DEFAULT_ALARM_TIME, hasMissedOneTimeAlarm, nextOneTimeAlarmDate, normalizeAlarmTime, zonedAlarmMinute,
} from "../../app/js/alarm/timing.js";

const alarm = { enabled: true, time: DEFAULT_ALARM_TIME };

function snapshot(iso, effectiveTimeZone = "Asia/Dubai") {
  return { instantMs: Date.parse(iso), effectiveTimeZone };
}

test("same-time alarms have separate occurrence receipts and deleting one only removes its receipt", () => {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const migrated = createAlarmTiming({ storage, alarmId: "alarm-1" });
  const added = createAlarmTiming({ storage, alarmId: "alarm-new" });
  const before = snapshot("2026-05-22T02:59:00Z");
  const due = snapshot("2026-05-22T03:00:00Z");
  assert.equal(migrated.isDue(before, alarm), false);
  assert.equal(added.isDue(before, alarm), false);
  assert.equal(migrated.isDue(due, alarm), true);
  assert.equal(added.isDue(due, alarm), true);
  assert.equal(added.isDue(due, alarm), false);
  added.forget();
  assert.equal(values.size, 1);
  assert.equal(values.get("eclock.alarm.lastOccurrence"), "2026-05-22T07:00");
});

test("normalizes valid alarm times and rejects invalid or sub-minute values", () => {
  assert.equal(normalizeAlarmTime("7:05"), "07:05");
  assert.equal(normalizeAlarmTime("00:00"), "00:00");
  assert.equal(normalizeAlarmTime("23:59"), "23:59");
  for (const value of ["24:00", "03:60", "x", "7:5", "07:05:00", 705, null]) {
    assert.equal(normalizeAlarmTime(value), null);
  }
});

test("a once alarm finds the next real minute across DST gaps and folds", () => {
  const next = (instant, hour, zone = "America/New_York") => nextOneTimeAlarmDate(Date.parse(instant), zone, hour);
  assert.equal(next("2026-05-22T02:59:59Z", "07:00", "Asia/Dubai"), "2026-05-22");
  assert.equal(next("2026-05-22T03:00:00Z", "07:00", "Asia/Dubai"), "2026-05-23");
  assert.equal(next("2026-03-08T06:00:00Z", "02:30"), "2026-03-09");
  assert.equal(next("2026-11-01T05:29:59Z", "01:30"), "2026-11-01");
  assert.equal(next("2026-11-01T05:40:00Z", "01:30"), "2026-11-02");
  assert.equal(next("2026-04-04T14:44:59Z", "01:45", "Australia/Lord_Howe"), "2026-04-05");
  assert.equal(next("2026-04-04T14:45:00Z", "01:45", "Australia/Lord_Howe"), "2026-04-06");
});

test("weekly weekdays and a one-time alarm are matched to the selected civil date", () => {
  const clock = iso => snapshot(iso, "America/Adak");
  const timing = createAlarmTiming();
  const weekly = { ...alarm, time: "23:15", repeat: "weekly", weekdays: [6] };
  assert.equal(timing.isDue(clock("2026-12-06T09:14:59Z"), weekly), false);
  assert.equal(timing.isDue(clock("2026-12-06T09:15:00Z"), weekly), true);
  assert.equal(timing.isDue(clock("2026-12-07T09:15:00Z"), weekly), false);

  const once = { ...weekly, time: "23:16", repeat: "once", date: "2026-12-05" };
  const due = clock("2026-12-06T09:16:00Z");
  assert.equal(timing.isDue(clock("2026-12-06T09:15:00Z"), once), false);
  assert.equal(timing.isDue(due, once), true);
  assert.equal(hasMissedOneTimeAlarm(once, zonedAlarmMinute(due.instantMs + 59_999, due.effectiveTimeZone)), false);
  assert.equal(hasMissedOneTimeAlarm(once, zonedAlarmMinute(due.instantMs + 60_000, due.effectiveTimeZone)), true);
  assert.equal(timing.isDue(clock("2026-12-07T09:16:00Z"), once), false);
});

test("fires only once in a sampled minute of the selected clock zone", () => {
  const timing = createAlarmTiming();
  const before = snapshot("2026-05-22T02:59:59Z");
  const due = { ...snapshot("2026-05-22T03:00:30Z"), displayDate: { year: 2029, month: 1, day: 1 } };
  assert.equal(timing.isDue(before, alarm), false);
  assert.equal(timing.isDue(due, alarm), true);
  assert.equal(timing.isDue(snapshot("2026-05-22T03:00:59Z"), alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-22T03:01:00Z"), alarm), false);
  assert.equal(timing.isDue(before, alarm), false);
  assert.equal(timing.isDue(due, alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-23T03:00:00Z"), alarm), true);
});

test("does not ring at startup, after resuming in the due minute, or for a missed minute", () => {
  const timing = createAlarmTiming();
  assert.equal(timing.isDue(snapshot("2026-05-22T03:00:10Z"), alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-23T02:59:59Z"), alarm), false);
  timing.suspend();
  assert.equal(timing.isDue(snapshot("2026-05-23T03:00:01Z"), alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-24T02:59:00Z"), alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-24T03:01:00Z"), alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-25T02:59:00Z"), alarm), false);
  assert.equal(timing.isDue(snapshot("2026-05-25T03:00:00Z"), alarm), true);
});

test("requires a prior visible observation after changing the time, zone or enabled state", () => {
  const timing = createAlarmTiming();
  const due = snapshot("2026-05-22T03:00:00Z");
  assert.equal(timing.isDue(snapshot("2026-05-22T02:59:00Z", "Europe/London"), alarm), false);
  assert.equal(timing.isDue(due, alarm), false);
  const reconfigured = { ...alarm, time: "07:01" };
  assert.equal(timing.isDue(snapshot("2026-05-22T03:01:01Z"), reconfigured), false);
  assert.equal(timing.isDue(snapshot("2026-05-23T03:00:59Z"), reconfigured), false);
  assert.equal(timing.isDue(snapshot("2026-05-23T03:00:59Z"), { ...reconfigured, enabled: false }), false);
  assert.equal(timing.isDue(snapshot("2026-05-23T03:01:00Z"), reconfigured), false);
});

test("consumes an inaudible sample and uses the actual local fallback when the clock has no usable IANA zone", () => {
  const timing = createAlarmTiming();
  const local = (day, hour, minute) => ({
    instantMs: new Date(2026, 4, day, hour, minute).getTime(), effectiveTimeZone: "device",
  });
  assert.equal(timing.isDue(local(20, 6, 59), alarm, false), false);
  assert.equal(timing.isDue(local(20, 7, 0), alarm), false);
  assert.equal(timing.isDue(local(21, 6, 59), alarm), false);
  assert.equal(timing.isDue(local(21, 7, 0), alarm, false), false);
  assert.equal(timing.isDue(local(21, 7, 0), alarm), false);
  assert.equal(timing.isDue(local(22, 6, 59), alarm), false);
  assert.equal(timing.isDue(local(22, 7, 0), alarm), true);
});

test("a persisted receipt suppresses the second occurrence of the DST hour after relaunch", () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const clock = iso => snapshot(iso, "America/New_York");
  const early = { ...alarm, time: "01:30" };
  const timing = createAlarmTiming({ storage });
  assert.equal(timing.isDue(clock("2026-11-01T05:29:59Z"), early), false);
  assert.equal(timing.isDue(clock("2026-11-01T05:30:00Z"), early), true);
  assert.deepEqual([...values.values()], ["2026-11-01T01:30"]);

  const relaunched = createAlarmTiming({ storage });
  assert.equal(timing.isDue(clock("2026-11-01T06:29:59Z"), early), false);
  assert.equal(timing.isDue(clock("2026-11-01T06:30:00Z"), early), false);
  assert.equal(relaunched.isDue(clock("2026-11-01T06:29:59Z"), early), false);
  assert.equal(relaunched.isDue(clock("2026-11-01T06:30:00Z"), early), false);
  assert.equal(relaunched.isDue(clock("2026-11-02T06:30:00Z"), early), true);
});

test("resuming between the two DST occurrences does not replay a background alarm without a receipt", () => {
  const timing = createAlarmTiming();
  const clock = iso => snapshot(iso, "Australia/Lord_Howe");
  const early = { ...alarm, time: "01:45" };
  assert.equal(timing.isDue(clock("2026-04-04T15:14:59Z"), early), false);
  assert.equal(timing.isDue(clock("2026-04-04T15:15:00Z"), early), false);
  assert.equal(timing.isDue(clock("2026-04-05T15:15:00Z"), early), true);
});

test("skips a nonexistent minute in a DST gap and accepts the next valid date", () => {
  const timing = createAlarmTiming();
  const clock = iso => snapshot(iso, "America/New_York");
  const early = { ...alarm, time: "02:30" };
  assert.equal(timing.isDue(clock("2026-03-08T06:59:59Z"), early), false);
  assert.equal(timing.isDue(clock("2026-03-08T07:00:00Z"), early), false);
  assert.equal(timing.isDue(clock("2026-03-08T07:30:00Z"), early), false);
  assert.equal(timing.isDue(clock("2026-03-09T06:30:00Z"), early), true);
});

test("works with unavailable storage and a fractional zone offset across the local date boundary", () => {
  const blocked = () => { throw new Error("Blocked storage"); };
  const timing = createAlarmTiming({ storage: { getItem: blocked, setItem: blocked } });
  const clock = iso => snapshot(iso, "Asia/Kathmandu");
  const midnight = { ...alarm, time: "00:00" };
  assert.equal(timing.isDue(clock("2026-05-22T18:14:59Z"), midnight), false);
  assert.equal(timing.isDue(clock("2026-05-22T18:15:00Z"), midnight), true);
  assert.equal(timing.isDue(clock("2026-05-22T18:15:50Z"), midnight), false);
});
