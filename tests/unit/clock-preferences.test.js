import assert from "node:assert/strict";
import test from "node:test";
import {
  PREFERENCES_KEY,
  createPreferences,
} from "../../app/js/settings/preferences.js";

function storedClock(initial) {
  let raw = initial;
  return {
    getItem: (key) => key === PREFERENCES_KEY ? raw : null,
    setItem(key, value) {
      assert.equal(key, PREFERENCES_KEY);
      raw = value;
    },
  };
}

test("numeral selection survives a new session independently of zone and time format", () => {
  const storage = storedClock(null);
  const settings = createPreferences(storage);
  settings.update("hourCycle", "h12");
  settings.update("timeZoneChoice", "Asia/Dubai");
  settings.update("numberingSystem", "latn");

  const restored = createPreferences(storage);
  assert.deepEqual(restored.preferences, {
    hourCycle: "h12",
    showSeconds: false,
    timeZoneChoice: "Asia/Dubai",
    numberingSystem: "latn",
    calendarSystem: "gregory",
    firstWeekday: 6,
  });
  assert.equal(restored.unsaved, false);
});

test("an unsupported schema remains intact when a session preference changes", () => {
  const original = '{"schemaVersion":2,"clock":{"hourCycle":"h12"},"theme":"amber"}';
  const storage = storedClock(original);
  const settings = createPreferences(storage);
  settings.update("showSeconds", true);

  assert.equal(settings.preferences.showSeconds, true);
  assert.equal(settings.unsaved, true);
  assert.equal(storage.getItem(PREFERENCES_KEY), original);
  assert.equal(createPreferences(storage).preferences.showSeconds, false);
});

test("a failed write leaves preferences usable for the session", () => {
  const storage = storedClock(null);
  storage.setItem = () => { throw new Error("write denied"); };
  const settings = createPreferences(storage);
  settings.update("hourCycle", "h12");
  settings.sync();

  assert.equal(settings.preferences.hourCycle, "h12");
  assert.equal(settings.unsaved, true);
});

test("a preference change preserves an unrelated setting saved by another client", () => {
  const storage = storedClock(null);
  const first = createPreferences(storage);
  const second = createPreferences(storage);
  first.update("showSeconds", true);
  second.update("numberingSystem", "latn");
  first.sync();

  assert.deepEqual(first.preferences, second.preferences);
  assert.equal(first.preferences.showSeconds, true);
  assert.equal(first.preferences.numberingSystem, "latn");
});

test("calendar selection and first weekday extend a saved clock-only record", () => {
  const storage = storedClock('{"schemaVersion":1,"clock":{"timeZoneChoice":"Asia/Dubai","numberingSystem":"latn"}}');
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.calendarSystem, "gregory");
  assert.equal(settings.preferences.firstWeekday, 6);

  settings.update("calendarSystem", "hijri");
  settings.update("firstWeekday", 0);
  const restored = createPreferences(storage);
  assert.equal(restored.preferences.calendarSystem, "hijri");
  assert.equal(restored.preferences.firstWeekday, 0);
  assert.equal(restored.preferences.timeZoneChoice, "Asia/Dubai");
  assert.equal(restored.preferences.numberingSystem, "latn");
});
