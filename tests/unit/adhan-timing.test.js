import assert from "node:assert/strict";
import test from "node:test";
import { createAdhanTiming } from "../../app/js/prayer/adhan-timing.js";

const fajrInstant = Date.parse("2026-02-18T01:33:00Z");
const dhuhrInstant = Date.parse("2026-02-18T08:35:00Z");
const fajr = { name: "fajr", instantMs: fajrInstant };
const dhuhr = { name: "dhuhr", instantMs: dhuhrInstant };

test("plays once in the matching minute through redraws, position changes and backwards jumps", () => {
  const shouldPlay = createAdhanTiming();
  assert.equal(shouldPlay(fajr, fajrInstant, true), true);
  assert.equal(shouldPlay({ ...fajr }, fajrInstant + 15_000, true), false);
  assert.equal(shouldPlay({ ...fajr, name: "maghrib" }, fajrInstant + 30_000, true), false);
  assert.equal(shouldPlay(dhuhr, dhuhrInstant + 20_000, true), true);
  assert.equal(shouldPlay(fajr, fajrInstant, true), false);
  assert.equal(shouldPlay(dhuhr, dhuhrInstant, true), false);
});

test("leaves silent idle, sunrise and past minutes after a delayed refresh", () => {
  const shouldPlay = createAdhanTiming();
  assert.equal(shouldPlay(null, fajrInstant, true), false);
  assert.equal(shouldPlay({ ...fajr, name: "sunrise" }, fajrInstant, true), false);
  assert.equal(shouldPlay(fajr, fajrInstant - 1, true), false);
  assert.equal(shouldPlay(fajr, fajrInstant + 60_000, true), false);
  assert.equal(shouldPlay(fajr, fajrInstant + 600_000, true), false);
  assert.equal(shouldPlay(dhuhr, dhuhrInstant + 59_999, true), true);
});

test("consumes an event missed with playback disabled and allows the next prayer", () => {
  const shouldPlay = createAdhanTiming();
  assert.equal(shouldPlay(fajr, fajrInstant, false), false);
  assert.equal(shouldPlay(fajr, fajrInstant + 1000, true), false);
  assert.equal(shouldPlay(dhuhr, dhuhrInstant, true), true);
});

test("accepts a new valid prayer after correcting an advanced system clock", () => {
  const shouldPlay = createAdhanTiming();
  const future = { ...dhuhr, instantMs: dhuhrInstant + 86_400_000 };
  assert.equal(shouldPlay(future, future.instantMs, true), true);
  assert.equal(shouldPlay(fajr, fajrInstant, true), true);
  assert.equal(shouldPlay(dhuhr, dhuhrInstant, true), true);
  assert.equal(shouldPlay(future, future.instantMs, true), false);
});
