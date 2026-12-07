import assert from "node:assert/strict";
import test from "node:test";
import { createBundledAdhanSchedule } from "../../app/js/prayer/bundled-adhan-schedule.js";

const calls = [
  { instantMs: Date.parse("2026-02-18T01:33:00Z"), recording: "adhan-fajr.mp3" },
  { instantMs: Date.parse("2026-02-18T08:36:00Z"), recording: "adhan.mp3" },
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

test("stale bridge replies cannot hide a playing call or cause a duplicate JavaScript start", async () => {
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
  const offlineBridge = createBundledAdhanSchedule(async () => { throw new Error("Lost reply"); }, events, () => {});
  await offlineBridge.update(calls);
  assert.equal(offlineBridge.failed, true);
  assert.equal(offlineBridge.manages(calls[0].instantMs), true);
});
