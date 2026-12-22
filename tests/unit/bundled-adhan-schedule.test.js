import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { createBundledAdhanSchedule } from "../../app/js/prayer/bundled-adhan-schedule.js";

const calls = [
  { instantMs: Date.parse("2026-02-18T01:33:00Z"), recording: "adhan-mishary-alafasy-fajr.mp3" },
  { instantMs: Date.parse("2026-02-18T08:36:00Z"), recording: "adhan-islamhouse-034.mp3" },
];

test("scheduled calls are delegated once and manual stop preserves the remaining schedule", async () => {
  const events = new EventTarget();
  const messages = [];
  const schedule = createBundledAdhanSchedule(async message => {
    messages.push(message);
    return { ok: true, playing: false, failed: false, revision: message.action === "schedule" ? 1 : 3 };
  }, events, () => {});
  await schedule.update(calls);
  await schedule.update([...calls]);
  assert.deepEqual(messages, [{ action: "schedule", calls }]);
  events.dispatchEvent(new CustomEvent("eclockadhanscheduledchange", {
    detail: { playing: true, failed: false, revision: 2 },
  }));
  assert.equal(schedule.playing, true);
  await schedule.stop();
  assert.equal(schedule.playing, false);
  assert.deepEqual(messages.at(-1), { action: "stopScheduled" });
  assert.ok(calls.every(call => schedule.manages(call.instantMs)));
  await schedule.update([]);
  assert.equal(schedule.manages(calls[0].instantMs), false);
});

test("stale bridge replies cannot hide a playing call", async () => {
  const events = new EventTarget();
  let reply;
  const schedule = createBundledAdhanSchedule(() => new Promise(resolve => { reply = resolve; }), events, () => {});
  const pending = schedule.update(calls);
  events.dispatchEvent(new CustomEvent("eclockadhanscheduledchange", {
    detail: { playing: true, failed: false, revision: 3 },
  }));
  reply({ ok: true, playing: false, failed: false, revision: 2 });
  await pending;
  assert.equal(schedule.playing, true);
});

test("a lost timetable reply retains native ownership and retries without a new timetable", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: calls[0].instantMs - 1_000 });
  const events = new EventTarget();
  const messages = [];
  const schedule = createBundledAdhanSchedule(async (message) => {
    messages.push(message);
    if (messages.length === 1) throw new Error("Lost reply");
    if (messages.length === 2) return { ok: false };
    return { ok: true, playing: false, failed: false, revision: 1 };
  }, events, () => {});

  await schedule.update(calls);
  const initialRequest = { action: "schedule", calls };
  const recoveredRequest = { ...initialRequest, retrySinceMs: Date.now() };
  assert.equal(schedule.failed, true);
  assert.equal(schedule.manages(calls[0].instantMs), true);
  await schedule.update([...calls]);
  assert.equal(messages.length, 1);

  t.mock.timers.tick(1_000);
  await setImmediate();
  assert.equal(messages.length, 2);
  t.mock.timers.tick(4_999);
  await setImmediate();
  assert.equal(messages.length, 2);
  t.mock.timers.tick(1);
  await setImmediate();
  assert.equal(schedule.failed, false);
  assert.deepEqual(messages, [initialRequest, recoveredRequest, recoveredRequest]);
});

test("visibility resumes a failed request and clearing the schedule cancels any retry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const events = new EventTarget();
  events.document = new EventTarget();
  events.document.hidden = true;
  const messages = [];
  const schedule = createBundledAdhanSchedule(async (message) => {
    messages.push(message);
    return message.calls.length > 0 ? { ok: false } : { ok: true, playing: false, failed: false, revision: 1 };
  }, events, () => {});

  await schedule.update(calls);
  events.dispatchEvent(new Event("eclockforegroundactive"));
  t.mock.timers.tick(15_000);
  assert.equal(messages.length, 1);

  events.document.hidden = false;
  events.document.dispatchEvent(new Event("visibilitychange"));
  await setImmediate();
  assert.equal(messages.length, 2);

  await schedule.update([]);
  t.mock.timers.tick(30_000);
  await setImmediate();
  assert.equal(messages.length, 3);
  assert.deepEqual(messages.at(-1), { action: "schedule", calls: [] });
  assert.equal(schedule.manages(calls[0].instantMs), false);
});
