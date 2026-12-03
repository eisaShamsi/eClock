import assert from "node:assert/strict";
import test from "node:test";
import {
  CLOCK_SETTINGS_KEY,
  createClockSettings,
} from "../../app/js/settings/clock-preferences.js";

function storedClock(initial) {
  let raw = initial;
  return {
    getItem: (key) => key === CLOCK_SETTINGS_KEY ? raw : null,
    setItem(key, value) {
      assert.equal(key, CLOCK_SETTINGS_KEY);
      raw = value;
    },
  };
}

test("numeral selection survives a new session independently of zone and time format", () => {
  const storage = storedClock(null);
  const settings = createClockSettings(storage);
  settings.update("hourCycle", "h12");
  settings.update("timeZoneChoice", "Asia/Dubai");
  settings.update("numberingSystem", "latn");

  const restored = createClockSettings(storage);
  assert.deepEqual(restored.preferences, {
    hourCycle: "h12",
    showSeconds: false,
    timeZoneChoice: "Asia/Dubai",
    numberingSystem: "latn",
  });
  assert.equal(restored.unsaved, false);
});

test("an unsupported schema remains intact when a session preference changes", () => {
  const original = '{"schemaVersion":2,"clock":{"hourCycle":"h12"},"theme":"amber"}';
  const storage = storedClock(original);
  const settings = createClockSettings(storage);
  settings.update("showSeconds", true);

  assert.equal(settings.preferences.showSeconds, true);
  assert.equal(settings.unsaved, true);
  assert.equal(storage.getItem(CLOCK_SETTINGS_KEY), original);
  assert.equal(createClockSettings(storage).preferences.showSeconds, false);
});

test("a failed write leaves preferences usable for the session", () => {
  const storage = storedClock(null);
  storage.setItem = () => { throw new Error("write denied"); };
  const settings = createClockSettings(storage);
  settings.update("hourCycle", "h12");
  settings.sync();

  assert.equal(settings.preferences.hourCycle, "h12");
  assert.equal(settings.unsaved, true);
});

test("a preference change preserves an unrelated setting saved by another client", () => {
  const storage = storedClock(null);
  const first = createClockSettings(storage);
  const second = createClockSettings(storage);
  first.update("showSeconds", true);
  second.update("numberingSystem", "latn");
  first.sync();

  assert.deepEqual(first.preferences, second.preferences);
  assert.equal(first.preferences.showSeconds, true);
  assert.equal(first.preferences.numberingSystem, "latn");
});
