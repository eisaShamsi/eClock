import assert from "node:assert/strict";
import test from "node:test";
import { createClockController } from "../../app/js/clock/controller.js";

function createHarness() {
  const samples = [];
  const rendered = [];
  const pending = new Map();
  let nextTimer = 0;
  let instantMs = Date.parse("2026-01-02T14:34:59.250Z");
  let localSecond = 59;
  let showSeconds = true;

  const controller = createClockController({
    nowMs() {
      samples.push(instantMs);
      return instantMs;
    },
    setTimer(callback, delay) {
      const timer = { id: nextTimer++, callback, delay };
      pending.set(timer.id, timer);
      return timer.id;
    },
    clearTimer(id) {
      pending.delete(id);
    },
    readPreferences: () => ({ showSeconds }),
    projectClock: (sampledMs, preferences) => ({
      instantMs: sampledMs,
      showSeconds: preferences.showSeconds,
      localSecond,
    }),
    render: snapshot => rendered.push(snapshot),
  });

  return {
    controller,
    samples,
    rendered,
    pending,
    showSeconds(value) {
      showSeconds = value;
    },
    setSystemTime(isoDate, selectedZoneSecond) {
      instantMs = Date.parse(isoDate);
      localSecond = selectedZoneSecond;
    },
    scheduledTimer(delay) {
      assert.equal(pending.size, 1);
      const [timer] = pending.values();
      assert.equal(timer.delay, delay);
      return timer;
    },
    fire(timer) {
      pending.delete(timer.id);
      timer.callback();
    },
  };
}

test("T-CLK-002 aligns a single timer to the displayed second or local minute", () => {
  const harness = createHarness();

  harness.controller.resume();
  harness.scheduledTimer(750);
  assert.equal(harness.rendered.at(-1).showSeconds, true);

  // Model a zone whose local second differs from the UTC second.
  harness.setSystemTime("2026-01-02T14:35:15.125Z", 42);
  harness.showSeconds(false);
  harness.controller.refresh();

  harness.scheduledTimer(17_875);
  assert.equal(harness.rendered.at(-1).showSeconds, false);
  assert.equal(harness.samples.length, 2);
});

test("T-CLK-004 resamples after a delayed callback and forward and backward clock changes", () => {
  const harness = createHarness();

  harness.controller.resume();
  const initial = harness.scheduledTimer(750);

  harness.setSystemTime("2026-01-02T16:40:02.400Z", 2);
  harness.fire(initial);
  const afterForwardChange = harness.scheduledTimer(600);

  harness.setSystemTime("2026-01-02T10:02:03.000Z", 3);
  harness.fire(afterForwardChange);
  harness.scheduledTimer(1000);

  const expectedSamples = [
    "2026-01-02T14:34:59.250Z",
    "2026-01-02T16:40:02.400Z",
    "2026-01-02T10:02:03.000Z",
  ].map(value => Date.parse(value));
  assert.deepEqual(harness.samples, expectedSamples);
  assert.deepEqual(harness.rendered.map(snapshot => snapshot.instantMs), expectedSamples);
});

test("T-CLK-004 cancels pending work while paused and samples immediately on resume", () => {
  const harness = createHarness();

  harness.controller.refresh();
  assert.equal(harness.samples.length, 0);
  assert.equal(harness.pending.size, 0);

  harness.controller.resume();
  const active = harness.scheduledTimer(750);
  harness.controller.pause();
  assert.equal(harness.pending.size, 0);

  harness.setSystemTime("2026-01-03T00:00:00.010Z", 0);
  harness.controller.refresh();
  assert.equal(harness.samples.length, 1);

  harness.controller.resume();
  const resumed = harness.scheduledTimer(990);
  assert.equal(harness.rendered.at(-1).instantMs, Date.parse("2026-01-03T00:00:00.010Z"));

  harness.fire(active);
  assert.equal(harness.samples.length, 2);
  assert.equal(harness.rendered.length, 2);
  assert.equal(harness.scheduledTimer(990), resumed);
});

test("T-CLK-004 ignores a queued callback superseded by a visible refresh", () => {
  const harness = createHarness();
  harness.controller.resume();
  const superseded = harness.scheduledTimer(750);

  harness.setSystemTime("2026-01-02T14:35:00.020Z", 0);
  harness.controller.refresh();
  const replacement = harness.scheduledTimer(980);

  harness.fire(superseded);
  assert.equal(harness.samples.length, 2);
  assert.equal(harness.rendered.length, 2);
  assert.equal(harness.scheduledTimer(980), replacement);
});
