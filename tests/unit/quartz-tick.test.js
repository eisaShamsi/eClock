import assert from "node:assert/strict";
import test from "node:test";
import { createQuartzTick } from "../../app/js/clock/quartz-tick.js";

test("quartz sound plays once per new eligible second without replaying missed ticks", () => {
  let played = 0;
  const clock = createQuartzTick({ playNative: () => { played += 1; } });
  clock.sample(4200, true);
  clock.sample(4999, true);
  assert.equal(played, 0);

  clock.sample(5000, true);
  clock.sample(5800, true);
  clock.sample(8100, true);
  assert.equal(played, 2);

  clock.sample(9000, false);
  clock.sample(9600, true);
  assert.equal(played, 2);
  clock.sample(10_000, true);
  assert.equal(played, 3);

  clock.reset();
  clock.sample(88_000, true);
  clock.sample(44_000, true);
  assert.equal(played, 3);
  clock.sample(45_000, true);
  assert.equal(played, 4);
});
