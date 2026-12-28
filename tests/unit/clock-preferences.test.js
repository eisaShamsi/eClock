import assert from "node:assert/strict";
import test from "node:test";
import { astronomyMessagesFor } from "../../app/locales/astronomy.js";
import { clockDisplayLabelsFor } from "../../app/locales/clock-display.js";
import { getLocale, LOCALES, resolveNumberingSystem } from "../../app/js/i18n/locales.js";
import { DISPLAY_PRESETS } from "../../app/js/settings/display-presets.js";
import {
  PREFERENCES_KEY,
  createPreferences,
} from "../../app/js/settings/preferences.js";

const NIGHT_THEME_DEFAULTS = {
  nightThemeEnabled: false, nightThemeMode: "fixed", nightThemeStart: "22:00", nightThemeEnd: "06:00",
};
const NO_PRAYER_ADJUSTMENTS = { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };

function storedPreferences(initial) {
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
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  settings.update("hourCycle", "h12");
  settings.update("timeZoneChoice", "Asia/Dubai");
  settings.update("numberingSystem", "latn");

  const restored = createPreferences(storage);
  assert.deepEqual(restored.preferences, {
    locale: "ar-AE",
    hourCycle: "h12",
    showSeconds: false,
    timeZoneChoice: "Asia/Dubai",
    numberingSystem: "latn",
    calendarSystem: "gregory",
    firstWeekday: 6,
    showWeekNumbers: false,
    showDuror: false,
    showPrayerTimes: false,
    showPrayerCountdown: false,
    playAdhan: false,
    adhanRecordingId: "mishary-alafasy",
    prayerCityId: null,
    prayerAdjustments: NO_PRAYER_ADJUSTMENTS,
    hijriAdjustment: 0,
    clockStyle: "digital",
    analogFace: "classic",
    playClockTick: false,
    showAstronomy: false,
    theme: "dark",
    fontScale: 100,
    fontFamily: "system",
    autoDim: false,
    ...NIGHT_THEME_DEFAULTS,
    alarms: [],
    photoScreensaver: false,
    guidedAccessReminder: false,
  });
  assert.equal(restored.unsaved, false);
});

test("language follows locale numerals by default and leaves explicit choices independent", () => {
  const nativeDigits = { "ar-AE": "arab", "fa-IR": "arabext", "bn-BD": "beng", "my-MM": "mymr" };
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.locale, "ar-AE");
  assert.equal(settings.preferences.numberingSystem, "auto");
  settings.update("calendarSystem", "hijri-gregory");
  settings.update("firstWeekday", 1);
  settings.update("timeZoneChoice", "abu-dhabi");

  for (const { locale } of LOCALES) {
    settings.update("locale", locale);
    const restored = createPreferences(storage).preferences;
    assert.equal(restored.locale, locale);
    assert.equal(restored.calendarSystem, "hijri-gregory");
    assert.equal(restored.firstWeekday, 1);
    assert.equal(restored.timeZoneChoice, "abu-dhabi");
    assert.equal(
      resolveNumberingSystem(restored.numberingSystem, getLocale(locale)),
      nativeDigits[locale] ?? new Intl.NumberFormat(locale).resolvedOptions().numberingSystem,
    );
  }

  settings.update("numberingSystem", "arab");
  settings.update("locale", "fr-FR");
  const restored = createPreferences(storage).preferences;
  assert.equal(restored.numberingSystem, "arab");
  assert.equal(resolveNumberingSystem(restored.numberingSystem, getLocale(restored.locale)), "arab");

  settings.update("locale", "unsupported");
  assert.equal(createPreferences(storage).preferences.locale, "ar-AE");
});

test("an unsupported schema remains intact when a session preference changes", () => {
  const original = '{"schemaVersion":2,"clock":{"hourCycle":"h12"},"theme":"amber"}';
  const storage = storedPreferences(original);
  const settings = createPreferences(storage);
  settings.update("showSeconds", true);

  assert.equal(settings.preferences.showSeconds, true);
  assert.equal(settings.unsaved, true);
  assert.equal(storage.getItem(PREFERENCES_KEY), original);
  assert.equal(createPreferences(storage).preferences.showSeconds, false);
});

test("a failed write leaves preferences usable for the session", () => {
  const storage = storedPreferences(null);
  storage.setItem = () => { throw new Error("write denied"); };
  const settings = createPreferences(storage);
  settings.update("hourCycle", "h12");
  settings.sync();

  assert.equal(settings.preferences.hourCycle, "h12");
  assert.equal(settings.unsaved, true);
});

test("a preference change preserves an unrelated setting saved by another client", () => {
  const storage = storedPreferences(null);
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
  const storage = storedPreferences('{"schemaVersion":1,"clock":{"timeZoneChoice":"Asia/Dubai","numberingSystem":"latn"}}');
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.calendarSystem, "gregory");
  assert.equal(settings.preferences.firstWeekday, 6);
  assert.equal(settings.preferences.hijriAdjustment, 0);

  settings.update("calendarSystem", "hijri");
  settings.update("firstWeekday", 0);
  const restored = createPreferences(storage);
  assert.equal(restored.preferences.calendarSystem, "hijri");
  assert.equal(restored.preferences.firstWeekday, 0);
  assert.equal(restored.preferences.hijriAdjustment, 0);
  assert.equal(restored.preferences.timeZoneChoice, "Asia/Dubai");
  assert.equal(restored.preferences.numberingSystem, "latn");
});

test("T-UI-003 and T-UI-005 preserve themes and font sizes on reload", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  const displayChoices = [
    { theme: "light", fontScale: 90 },
    { theme: "amber", fontScale: 115 },
    { theme: "dark", fontScale: 130 },
    { theme: "amber", fontScale: 100 },
  ];

  for (const { theme, fontScale } of displayChoices) {
    settings.update("theme", theme);
    settings.update("fontScale", fontScale);
    const restored = createPreferences(storage);

    assert.equal(restored.preferences.theme, theme);
    assert.equal(restored.preferences.fontScale, fontScale);
    assert.equal(restored.unsaved, false);
    const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
    assert.equal(record.schemaVersion, 1);
    assert.deepEqual(record.display, {
      clockStyle: "digital", analogFace: "classic", playClockTick: false, showAstronomy: false,
      theme, fontScale, fontFamily: "system", autoDim: false, photoScreensaver: false, guidedAccessReminder: false,
      ...NIGHT_THEME_DEFAULTS,
    });
  }
});

test("display defaults extend legacy preferences while display edits preserve existing choices", () => {
  const legacy = {
    schemaVersion: 1,
    locale: "ar",
    clock: {
      hourCycle: "h12",
      showSeconds: true,
      timeZoneChoice: "Asia/Dubai",
      numberingSystem: "latn",
    },
    calendar: { calendarSystem: "hijri", firstWeekday: 1 },
  };
  const storage = storedPreferences(JSON.stringify(legacy));
  const settings = createPreferences(storage);

  assert.equal(settings.preferences.theme, "dark");
  assert.equal(settings.preferences.fontScale, 100);
  assert.equal(settings.preferences.fontFamily, "system");
  assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)), legacy);

  settings.update("theme", "amber");
  settings.update("fontScale", 115);

  assert.deepEqual(createPreferences(storage).preferences, {
    ...legacy.clock,
    ...legacy.calendar,
    locale: "ar-AE",
    hijriAdjustment: 0,
    showWeekNumbers: false,
    showDuror: false,
    showPrayerTimes: false,
    showPrayerCountdown: false,
    playAdhan: false,
    adhanRecordingId: "mishary-alafasy",
    prayerCityId: null,
    prayerAdjustments: NO_PRAYER_ADJUSTMENTS,
    clockStyle: "digital",
    analogFace: "classic",
    playClockTick: false,
    showAstronomy: false,
    theme: "amber",
    fontScale: 115,
    fontFamily: "system",
    autoDim: false,
    ...NIGHT_THEME_DEFAULTS,
    alarms: [],
    photoScreensaver: false,
    guidedAccessReminder: false,
  });
  assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)), {
    ...legacy,
    calendar: {
      ...legacy.calendar, hijriAdjustment: 0, showWeekNumbers: false, showDuror: false,
      showPrayerTimes: false, showPrayerCountdown: false, playAdhan: false,
      adhanRecordingId: "mishary-alafasy", prayerCityId: null, prayerAdjustments: NO_PRAYER_ADJUSTMENTS,
    },
    display: {
      clockStyle: "digital", analogFace: "classic", playClockTick: false, showAstronomy: false,
      theme: "amber", fontScale: 115, fontFamily: "system", autoDim: false,
      ...NIGHT_THEME_DEFAULTS,
      photoScreensaver: false, guidedAccessReminder: false,
    },
    alarms: [],
  });
});

test("legacy layouts are ignored and dropped on the next save while other settings survive", () => {
  for (const layout of ["balanced", "clock-first", "calendar-first", "unknown"]) {
    const legacy = {
      schemaVersion: 1,
      locale: "fr-FR",
      clock: { timeZoneChoice: "Asia/Dubai" },
      calendar: { calendarSystem: "hijri", showWeekNumbers: true },
      display: { layout, theme: "light", fontScale: 115, fontFamily: "dubai", autoDim: true, futureField: 7 },
    };
    const raw = JSON.stringify(legacy);
    const storage = storedPreferences(raw);
    const settings = createPreferences(storage);

    assert.equal(Object.hasOwn(settings.preferences, "layout"), false);
    assert.equal(storage.getItem(PREFERENCES_KEY), raw);
    settings.update("layout", "balanced");
    assert.equal(storage.getItem(PREFERENCES_KEY), raw);

    settings.update("showSeconds", true);
    assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)).display, {
      clockStyle: "digital", analogFace: "classic", playClockTick: false, showAstronomy: false,
      theme: "light", fontScale: 115, fontFamily: "dubai", autoDim: true, futureField: 7,
      ...NIGHT_THEME_DEFAULTS,
      photoScreensaver: false, guidedAccessReminder: false,
    });
    const restored = createPreferences(storage).preferences;
    assert.equal(restored.locale, "fr-FR");
    assert.equal(restored.calendarSystem, "hijri");
    assert.equal(restored.showWeekNumbers, true);
    assert.equal(restored.timeZoneChoice, "Asia/Dubai");
    assert.equal(restored.showSeconds, true);
  }
});

test("clock style and analog face persist independently and reset to digital", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  settings.update("clockStyle", "analog");
  settings.update("analogFace", "railway");
  assert.equal(createPreferences(storage).preferences.clockStyle, "analog");
  assert.equal(createPreferences(storage).preferences.analogFace, "railway");

  settings.update("clockStyle", "digital");
  assert.equal(createPreferences(storage).preferences.analogFace, "railway");
  settings.update("analogFace", "unsupported");
  assert.equal(createPreferences(storage).preferences.analogFace, "classic");

  settings.update("clockStyle", "analog");
  settings.reset();
  const restored = createPreferences(storage).preferences;
  assert.equal(restored.clockStyle, "digital");
  assert.equal(restored.analogFace, "classic");
});

test("T-UI-013 applies each preset in one write and preserves independent settings", () => {
  const record = {
    schemaVersion: 1,
    locale: "fr-FR",
    clock: { showSeconds: true, timeZoneChoice: "Asia/Dubai", numberingSystem: "latn" },
    calendar: { playAdhan: true, prayerCityId: "292672", firstWeekday: 1, calendarSystem: "hijri" },
    display: { theme: "light", analogFace: "railway", nightThemeEnabled: true, nightThemeMode: "solar" },
    alarms: [{ id: "wake-up", time: "06:30", repeat: "daily", enabled: true }],
  };
  for (const choice of Object.values(DISPLAY_PRESETS)) {
    const storage = storedPreferences(JSON.stringify(record));
    const write = storage.setItem;
    let writes = 0;
    storage.setItem = (key, value) => {
      writes += 1;
      write(key, value);
    };
    const settings = createPreferences(storage);
    const previous = settings.preferences;
    settings.updateMany(choice);
    assert.equal(writes, 1);
    assert.deepEqual(createPreferences(storage).preferences, { ...previous, ...choice });
  }
});

test("T-UI-014 preserves an enabled night theme through reload and restores defaults", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1, display: { theme: "amber", nightThemeStart: "25:00", nightThemeMode: "unrecognized" },
  }));
  const settings = createPreferences(storage);
  for (const [key, value] of Object.entries(NIGHT_THEME_DEFAULTS)) assert.equal(settings.preferences[key], value);
  settings.updateMany({ nightThemeEnabled: true, nightThemeMode: "solar", nightThemeStart: "20:15", nightThemeEnd: "07:30" });
  const restored = createPreferences(storage);
  assert.equal(restored.preferences.theme, "amber");
  assert.equal(restored.preferences.nightThemeEnabled, true);
  assert.equal(restored.preferences.nightThemeMode, "solar");
  assert.equal(restored.preferences.nightThemeStart, "20:15");
  assert.equal(restored.preferences.nightThemeEnd, "07:30");
  restored.reset();
  for (const [key, value] of Object.entries(NIGHT_THEME_DEFAULTS)) assert.equal(restored.preferences[key], value);
});

test("clock ticking defaults to silent and retains its opt-in across display and seconds settings", () => {
  const storage = storedPreferences(JSON.stringify({ schemaVersion: 1, display: { clockStyle: "analog" } }));
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.playClockTick, false);

  settings.update("showSeconds", true);
  settings.update("playClockTick", true);
  settings.update("showSeconds", false);
  settings.update("clockStyle", "digital");
  const reopened = createPreferences(storage);
  assert.equal(reopened.preferences.playClockTick, true);
  const saved = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(saved.display.playClockTick, true);
  assert.equal(Object.hasOwn(saved.clock, "playClockTick"), false);

  reopened.update("clockStyle", "analog");
  reopened.update("showSeconds", true);
  assert.equal(reopened.preferences.playClockTick, true);
  reopened.update("playClockTick", "true");
  assert.equal(reopened.preferences.playClockTick, false);
  reopened.update("playClockTick", true);
  reopened.reset();
  assert.equal(createPreferences(storage).preferences.playClockTick, false);
});

test("each locale supplies the analog clock ticking label", () => {
  const fallback = clockDisplayLabelsFor("en-US");
  for (const { locale } of LOCALES) {
    const labels = clockDisplayLabelsFor(locale);
    if (locale !== "en-US") assert.notEqual(labels, fallback, locale);
    assert.ok(labels[7]?.trim(), locale);
  }
});

test("astronomy defaults off on first launch and upgrade, then persists independently of other displays", () => {
  assert.equal(createPreferences(storedPreferences(null)).preferences.showAstronomy, false);
  const legacy = { schemaVersion: 1, calendar: { showPrayerTimes: true }, display: { clockStyle: "analog" } };
  const storage = storedPreferences(JSON.stringify(legacy));
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.showAstronomy, false);
  assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)), legacy);

  settings.update("showAstronomy", true);
  settings.update("clockStyle", "digital");
  settings.update("showPrayerTimes", false);
  const reopened = createPreferences(storage);
  assert.equal(reopened.preferences.showAstronomy, true);
  const saved = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(saved.display.showAstronomy, true);
  assert.equal(Object.hasOwn(saved.clock, "showAstronomy"), false);
  assert.equal(Object.hasOwn(saved.calendar, "showAstronomy"), false);

  reopened.update("showAstronomy", "true");
  assert.equal(createPreferences(storage).preferences.showAstronomy, false);
  reopened.update("showAstronomy", true);
  reopened.reset();
  assert.equal(createPreferences(storage).preferences.showAstronomy, false);
});

test("each locale supplies the astronomy setting label", () => {
  const fallback = astronomyMessagesFor("ar-AE");
  for (const { locale } of LOCALES) {
    const messages = astronomyMessagesFor(locale);
    if (locale !== "ar-AE") assert.notEqual(messages, fallback, locale);
    assert.ok(messages.settingLabel?.trim(), locale);
  }
});

test("unsupported display options fall back field by field", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1,
    display: { theme: "light", fontScale: "115" },
  }));
  const settings = createPreferences(storage);

  assert.equal(settings.preferences.theme, "light");
  assert.equal(settings.preferences.fontScale, 100);

  settings.update("theme", "blue");
  settings.update("fontScale", 120);
  const restored = createPreferences(storage);

  assert.equal(restored.preferences.theme, "dark");
  assert.equal(restored.preferences.fontScale, 100);
});

test("two clients preserve each other's display and calendar edits", () => {
  const storage = storedPreferences(null);
  const first = createPreferences(storage);
  const second = createPreferences(storage);

  first.update("fontFamily", "dubai");
  second.update("theme", "light");
  first.update("firstWeekday", 1);
  second.update("fontScale", 130);
  first.sync();

  assert.deepEqual(first.preferences, second.preferences);
  assert.equal(first.preferences.fontFamily, "dubai");
  assert.equal(first.preferences.theme, "light");
  assert.equal(first.preferences.fontScale, 130);
  assert.equal(first.preferences.firstWeekday, 1);
});

test("T-UI-008 saves six supported typefaces independently and rejects unknown choices", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  settings.update("calendarSystem", "hijri");
  settings.update("numberingSystem", "latn");
  settings.update("fontScale", 130);

  for (const family of ["system", "dubai", "calibri", "arial", "noto-sans-arabic", "noto-naskh-arabic"]) {
    settings.update("fontFamily", family);
    const restored = createPreferences(storage).preferences;
    assert.equal(restored.fontFamily, family);
    assert.equal(restored.fontScale, 130);
    assert.equal(restored.numberingSystem, "latn");
    assert.equal(restored.calendarSystem, "hijri");
  }

  settings.update("fontFamily", "unsupported");
  assert.equal(createPreferences(storage).preferences.fontFamily, "system");
});

test("all calendar modes save independently of the signed Hijri adjustment and other preferences", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  settings.update("firstWeekday", 1);
  settings.update("numberingSystem", "latn");
  settings.update("timeZoneChoice", "Asia/Dubai");
  settings.update("hijriAdjustment", 1);

  for (const mode of ["gregory-hijri", "hijri-gregory", "hijri", "gregory"]) {
    settings.update("calendarSystem", mode);
    const restored = createPreferences(storage).preferences;
    assert.equal(restored.calendarSystem, mode);
    assert.equal(restored.hijriAdjustment, 1);
    assert.equal(restored.firstWeekday, 1);
    assert.equal(restored.numberingSystem, "latn");
    assert.equal(restored.timeZoneChoice, "Asia/Dubai");
  }

  settings.update("calendarSystem", "gregory-hijri");
  settings.update("hijriAdjustment", -1);
  assert.equal(createPreferences(storage).preferences.hijriAdjustment, -1);
  settings.update("hijriAdjustment", 0);
  assert.equal(createPreferences(storage).preferences.hijriAdjustment, 0);

  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(record.schemaVersion, 1);
  assert.deepEqual(record.calendar, {
    calendarSystem: "gregory-hijri", firstWeekday: 1, hijriAdjustment: 0, showWeekNumbers: false,
    showDuror: false, showPrayerTimes: false, showPrayerCountdown: false, playAdhan: false,
    adhanRecordingId: "mishary-alafasy", prayerCityId: null, prayerAdjustments: NO_PRAYER_ADJUSTMENTS,
  });
});

test("prayer-minute adjustments extend legacy records and preserve concurrent edits for other prayers", () => {
  const legacy = { schemaVersion: 1, calendar: { showPrayerTimes: true, prayerCityId: "292672" } };
  const storage = storedPreferences(JSON.stringify(legacy));
  const first = createPreferences(storage);
  const second = createPreferences(storage);
  assert.deepEqual(first.preferences.prayerAdjustments, NO_PRAYER_ADJUSTMENTS);
  assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)), legacy);

  first.updatePrayerAdjustment("fajr", -30);
  second.updatePrayerAdjustment("isha", 30);
  second.updatePrayerAdjustment("sunrise", 10);
  first.sync();
  const expected = { ...NO_PRAYER_ADJUSTMENTS, fajr: -30, isha: 30 };
  assert.deepEqual(first.preferences.prayerAdjustments, expected);
  assert.deepEqual(second.preferences.prayerAdjustments, expected);
  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.deepEqual(record.calendar.prayerAdjustments, expected);
  assert.equal(record.calendar.prayerCityId, "292672");
  assert.equal(record.clock.prayerAdjustments, undefined);

  first.update("prayerAdjustments", {});
  const restored = createPreferences(storage).preferences;
  assert.deepEqual(restored.prayerAdjustments, NO_PRAYER_ADJUSTMENTS);
  assert.equal(restored.prayerCityId, "292672");
  assert.equal(restored.showPrayerTimes, true);
});

test("only valid signed whole-minute prayer adjustments are loaded", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1,
    calendar: { prayerAdjustments: { fajr: -31, dhuhr: 1.5, asr: 30, maghrib: "-2", isha: 31, sunrise: 5 } },
  }));
  const settings = createPreferences(storage);
  assert.deepEqual(settings.preferences.prayerAdjustments, { ...NO_PRAYER_ADJUSTMENTS, asr: 30 });
  settings.reset();
  assert.deepEqual(createPreferences(storage).preferences.prayerAdjustments, NO_PRAYER_ADJUSTMENTS);
});

test("prayer times visibility is opt-in and persists independently of the clock zone", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.showPrayerTimes, false);
  settings.update("showPrayerTimes", true);
  settings.update("timeZoneChoice", "Asia/Dubai");
  settings.update("prayerCityId", "292968");

  const restored = createPreferences(storage);
  assert.equal(restored.preferences.showPrayerTimes, true);
  assert.equal(restored.preferences.timeZoneChoice, "Asia/Dubai");
  assert.equal(restored.preferences.prayerCityId, "292968");
  assert.equal(JSON.parse(storage.getItem(PREFERENCES_KEY)).calendar.showPrayerTimes, true);

  settings.update("prayerCityId", "unknown");
  assert.equal(createPreferences(storage).preferences.prayerCityId, null);
});

test("Adhan uses an explicit boolean opt-in stored with the calendar preferences", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1,
    calendar: { showPrayerTimes: true, prayerCityId: "292968", playAdhan: "true" },
  }));
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.playAdhan, false);

  settings.update("playAdhan", true);
  settings.update("showPrayerTimes", false);
  const restored = createPreferences(storage);
  assert.equal(restored.preferences.showPrayerTimes, false);
  assert.equal(restored.preferences.playAdhan, true);
  assert.equal(restored.preferences.prayerCityId, "292968");
  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(record.calendar.playAdhan, true);
  assert.equal(Object.hasOwn(record.clock, "playAdhan"), false);

  restored.update("playAdhan", false);
  assert.equal(createPreferences(storage).preferences.playAdhan, false);
});

test("CAL-019 prayer countdown is saved as a separate, default-off preference", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1,
    calendar: { prayerCityId: "292968", showPrayerTimes: true, playAdhan: true },
  }));
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.showPrayerCountdown, false);

  settings.update("showPrayerCountdown", true);
  settings.update("showPrayerTimes", false);
  const reopened = createPreferences(storage);
  assert.equal(reopened.preferences.showPrayerCountdown, true);
  assert.equal(reopened.preferences.showPrayerTimes, false);
  assert.equal(reopened.preferences.playAdhan, true);
  assert.equal(reopened.preferences.prayerCityId, "292968");
  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(record.calendar.showPrayerCountdown, true);
  assert.equal(Object.hasOwn(record.clock, "showPrayerCountdown"), false);

  reopened.update("showPrayerCountdown", "true");
  assert.equal(createPreferences(storage).preferences.showPrayerCountdown, false);
  reopened.update("showPrayerCountdown", true);
  reopened.reset();
  assert.equal(createPreferences(storage).preferences.showPrayerCountdown, false);
});

test("saved Adhan IDs migrate without changing other stored settings", () => {
  const replacements = [
    ["islamhouse-008", "ali-mulla"], ["islamhouse-038", "mishary-alafasy"], ["alafasy", "mishary-alafasy"],
    ["makkah", "mishary-alafasy"], ["islamhouse-035", "mishary-alafasy"], ["madinah", "mishary-alafasy"],
    ["azhar", "mishary-alafasy"], ["jerusalem", "mishary-alafasy"], ["__proto__", "mishary-alafasy"], [1, "mishary-alafasy"],
  ];
  for (const [oldId, newId] of replacements) {
    const original = {
      schemaVersion: 1,
      locale: "ar",
      clock: { timeZoneChoice: "Asia/Dubai", unrelated: "kept" },
      calendar: { playAdhan: true, adhanRecordingId: oldId, prayerCityId: "292968", extra: [1, 2] },
      display: { theme: "amber", layout: "calendar-first" },
      alarms: [{ unrelated: "unchanged" }],
    };
    const storage = storedPreferences(JSON.stringify(original));
    const settings = createPreferences(storage);

    assert.equal(settings.preferences.adhanRecordingId, newId);
    assert.equal(settings.preferences.playAdhan, true);
    assert.equal(settings.preferences.prayerCityId, "292968");
    assert.deepEqual(JSON.parse(storage.getItem(PREFERENCES_KEY)), {
      ...original,
      calendar: { ...original.calendar, adhanRecordingId: newId },
    });
  }
});

test("Adhan migration retries a failed write and leaves absent or newer schemas alone", () => {
  for (const original of [
    '{"schemaVersion":1,"calendar":{"playAdhan":true}}',
    '{"schemaVersion":2,"calendar":{"adhanRecordingId":"islamhouse-038"}}',
  ]) {
    const storage = storedPreferences(original);
    assert.equal(createPreferences(storage).preferences.adhanRecordingId, "mishary-alafasy");
    assert.equal(storage.getItem(PREFERENCES_KEY), original);
  }

  const original = '{"schemaVersion":1,"calendar":{"adhanRecordingId":"islamhouse-038"}}';
  const storage = storedPreferences(original);
  const setItem = storage.setItem;
  storage.setItem = () => { throw new Error("Storage is unavailable"); };
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.adhanRecordingId, "mishary-alafasy");
  assert.equal(settings.unsaved, true);
  assert.equal(storage.getItem(PREFERENCES_KEY), original);

  storage.setItem = setItem;
  settings.sync();
  assert.equal(settings.unsaved, false);
  assert.equal(JSON.parse(storage.getItem(PREFERENCES_KEY)).calendar.adhanRecordingId, "mishary-alafasy");
});

test("adhan recordings persist with calendar preferences independently of playback and city", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  settings.update("prayerCityId", "292968");
  settings.update("timeZoneChoice", "Asia/Dubai");

  for (const adhanRecordingId of ["ali-mulla", "abdulmajeed-yahya", "mishary-alafasy"]) {
    settings.update("adhanRecordingId", adhanRecordingId);
    const restored = createPreferences(storage).preferences;
    assert.equal(restored.adhanRecordingId, adhanRecordingId);
    assert.equal(restored.playAdhan, false);
    assert.equal(restored.prayerCityId, "292968");
    assert.equal(restored.timeZoneChoice, "Asia/Dubai");
    const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
    assert.equal(record.calendar.adhanRecordingId, adhanRecordingId);
    assert.equal(Object.hasOwn(record.clock, "adhanRecordingId"), false);
  }

  settings.update("playAdhan", true);
  assert.equal(createPreferences(storage).preferences.adhanRecordingId, "mishary-alafasy");
  settings.update("adhanRecordingId", "unsupported");
  const restored = createPreferences(storage).preferences;
  assert.equal(restored.adhanRecordingId, "mishary-alafasy");
  assert.equal(restored.playAdhan, true);
});

test("Dirat Al-Duror is opt-in and persists independently of prayer times", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.showDuror, false);

  settings.update("showDuror", true);
  assert.equal(createPreferences(storage).preferences.showDuror, true);
  assert.equal(createPreferences(storage).preferences.showPrayerTimes, false);

  settings.update("showPrayerTimes", true);
  settings.update("showDuror", false);
  const restored = createPreferences(storage).preferences;
  assert.equal(restored.showDuror, false);
  assert.equal(restored.showPrayerTimes, true);
});

test("week numbers and new secondary calendar choices persist independently", () => {
  const storage = storedPreferences(null);
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.showWeekNumbers, false);

  settings.update("showWeekNumbers", true);
  settings.update("calendarSystem", "hijri-persian");
  settings.update("firstWeekday", 1);

  assert.equal(createPreferences(storage).preferences.showWeekNumbers, true);
  assert.equal(createPreferences(storage).preferences.calendarSystem, "hijri-persian");
  settings.update("showWeekNumbers", false);
  const restored = createPreferences(storage).preferences;
  assert.equal(restored.showWeekNumbers, false);
  assert.equal(restored.calendarSystem, "hijri-persian");
  assert.equal(restored.firstWeekday, 1);
});

test("unsupported calendar mode and adjustment values use their own defaults", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1,
    calendar: { calendarSystem: "unknown", hijriAdjustment: "1", firstWeekday: 1 },
  }));
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.calendarSystem, "gregory");
  assert.equal(settings.preferences.hijriAdjustment, 0);
  assert.equal(settings.preferences.firstWeekday, 1);

  settings.update("calendarSystem", "hijri-gregory");
  settings.update("hijriAdjustment", 2);
  const restored = createPreferences(storage).preferences;
  assert.equal(restored.calendarSystem, "hijri-gregory");
  assert.equal(restored.hijriAdjustment, 0);
  assert.equal(restored.firstWeekday, 1);
});

test("restoring defaults replaces the settings record in one write", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1,
    locale: "en-US",
    display: { theme: "light", layout: "calendar-first" },
    calendar: { showPrayerTimes: true, playAdhan: true, adhanRecordingId: "mishary-alafasy" },
  }));
  const originalSetItem = storage.setItem;
  const writes = [];
  storage.setItem = (key, value) => {
    writes.push(key);
    originalSetItem(key, value);
  };
  const settings = createPreferences(storage);
  settings.reset();
  const defaults = createPreferences(storedPreferences(null)).preferences;

  assert.deepEqual(writes, [PREFERENCES_KEY]);
  assert.deepEqual(settings.preferences, defaults);
  assert.deepEqual(createPreferences(storage).preferences, defaults);
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(PREFERENCES_KEY)).display, "layout"), false);
  assert.equal(settings.unsaved, false);
});

test("an explicit restore replaces a newer schema and can recover after a failed write", () => {
  const newer = JSON.stringify({ schemaVersion: 2, locale: "en-US", newerPreference: true });
  const storage = storedPreferences(newer);
  const originalSetItem = storage.setItem;
  storage.setItem = () => { throw new Error("Storage is unavailable"); };
  const settings = createPreferences(storage);
  settings.reset();
  assert.equal(settings.unsaved, true);
  assert.equal(storage.getItem(PREFERENCES_KEY), newer);

  storage.setItem = originalSetItem;
  settings.update("theme", "amber");
  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(record.schemaVersion, 1);
  assert.equal(record.locale, "ar-AE");
  assert.equal(record.display.theme, "amber");
  assert.equal(Object.hasOwn(record, "newerPreference"), false);
  assert.equal(settings.unsaved, false);
});

test("automatic dimming is opt-in and persists independently of the theme", () => {
  const storage = storedPreferences(JSON.stringify({ schemaVersion: 1, display: { theme: "light" } }));
  const settings = createPreferences(storage);
  assert.equal(settings.preferences.autoDim, false);

  settings.update("autoDim", true);
  const reopened = createPreferences(storage);
  assert.equal(reopened.preferences.autoDim, true);
  assert.equal(reopened.preferences.theme, "light");
  assert.equal(JSON.parse(storage.getItem(PREFERENCES_KEY)).display.autoDim, true);

  reopened.reset();
  assert.equal(createPreferences(storage).preferences.autoDim, false);
});

test("an obsolete keep-awake opt-out leaves the rest of the display preferences intact", () => {
  const storage = storedPreferences(JSON.stringify({
    schemaVersion: 1, display: { theme: "amber", keepAwake: false, fontScale: 115 },
  }));
  const settings = createPreferences(storage);
  assert.equal(Object.hasOwn(settings.preferences, "keepAwake"), false);
  settings.update("fontFamily", "dubai");
  const reopened = createPreferences(storage);
  assert.equal(reopened.preferences.theme, "amber");
  assert.equal(reopened.preferences.fontScale, 115);
  assert.equal(reopened.preferences.fontFamily, "dubai");
  assert.equal(Object.hasOwn(JSON.parse(storage.getItem(PREFERENCES_KEY)).display, "keepAwake"), false);
});

test("four named optional alarms persist independently of display and clock preferences", () => {
  const storage = storedPreferences(JSON.stringify({ schemaVersion: 1, clock: { timeZoneChoice: "abu-dhabi" } }));
  const settings = createPreferences(storage);
  assert.deepEqual(settings.preferences.alarms, []);
  settings.updateAlarms(alarms => [...alarms, { id: "a", time: "6:35", tone: "westminster", enabled: true, name: " صبح " }]);
  settings.updateAlarms(alarms => [
    ...alarms, { id: "a", time: "11:11" }, { id: "invalid/other" },
    { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" },
  ]);
  settings.update("photoScreensaver", true);
  settings.update("guidedAccessReminder", true);
  const reopened = createPreferences(storage);
  assert.deepEqual(reopened.preferences.alarms.map(alarm => alarm.id), ["a", "b", "c", "d"]);
  const daily = { repeat: "daily", weekdays: [], date: null };
  assert.deepEqual(reopened.preferences.alarms[0], { ...daily, id: "a", time: "06:35", tone: "westminster", enabled: true, name: "صبح" });
  assert.deepEqual(reopened.preferences.alarms[1], { ...daily, id: "b", time: "07:00", tone: "twin-bell", enabled: false, name: "" });
  assert.equal(reopened.preferences.timeZoneChoice, "abu-dhabi");
  assert.equal(reopened.preferences.photoScreensaver, true);
  assert.equal(reopened.preferences.guidedAccessReminder, true);
  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(Object.hasOwn(record.clock, "alarms"), false);
  reopened.reset();
  assert.deepEqual(reopened.preferences.alarms, []);
  assert.equal(reopened.preferences.photoScreensaver, false);
  assert.equal(reopened.preferences.guidedAccessReminder, false);
});

test("the previous single alarm migrates once, and a removed alarm does not return", () => {
  const alarm = { enabled: false, time: "06:37", tone: "rising-chime" };
  const storage = storedPreferences(JSON.stringify({ schemaVersion: 1, alarm }));
  const settings = createPreferences(storage);
  assert.deepEqual(settings.preferences.alarms, [{ id: "alarm-1", name: "", repeat: "daily", date: null, weekdays: [], ...alarm }]);
  settings.updateAlarms(() => []);
  assert.deepEqual(createPreferences(storage).preferences.alarms, []);
  const record = JSON.parse(storage.getItem(PREFERENCES_KEY));
  assert.equal(Object.hasOwn(record, "alarm"), false);

  const defaultAlarm = { enabled: false, time: "07:00", tone: "twin-bell" };
  assert.deepEqual(createPreferences(storedPreferences(JSON.stringify({ schemaVersion: 1, alarm: defaultAlarm }))).preferences.alarms, []);
});

test("weekly alarms preserve valid unique weekdays and once alarms require a real civil date", () => {
  const storage = storedPreferences(JSON.stringify({ schemaVersion: 1, alarms: [
    { id: "weekly", repeat: "weekly", enabled: true, weekdays: [6, 2, 2, 0, "1", 7] },
    { id: "invalid-days", repeat: "weekly", enabled: true, weekdays: [-1, 7] },
    { id: "leap", repeat: "once", enabled: true, date: "2028-02-29" },
    { id: "invalid-date", repeat: "once", enabled: true, date: "2026-02-29" },
  ] }));
  const { alarms } = createPreferences(storage).preferences;
  assert.deepEqual(alarms[0].weekdays, [0, 2, 6]);
  assert.equal(alarms[0].enabled, true);
  assert.equal(alarms[1].enabled, false);
  assert.equal(alarms[2].date, "2028-02-29");
  assert.equal(alarms[2].enabled, true);
  assert.equal(alarms[3].date, null);
  assert.equal(alarms[3].enabled, false);
});
