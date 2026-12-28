import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getLocale, LOCALES } from "../../app/js/i18n/locales.js";
import { displaySettingsMessagesFor } from "../../app/locales/display-settings.js";
import { prayerSettingsMessagesFor } from "../../app/locales/prayer-settings.js";

test("each bundled locale supplies the interface labels and calendar names", () => {
  const markup = readFileSync(new URL("../../app/index.html", import.meta.url), "utf8");
  const labelKeys = new Set(Array.from(markup.matchAll(/data-(?:aria-)?label="(\w+)"/g), ([, key]) => key));
  const arabic = getLocale();
  const retiredLabels = ["layout", "layoutBalanced", "layoutClockFirst", "layoutCalendarFirst"];

  assert.equal(LOCALES.length, 36);
  assert.equal(new Set(LOCALES.map(({ locale }) => locale)).size, LOCALES.length);
  for (const { locale } of LOCALES) {
    const pack = getLocale(locale);
    assert.equal(Intl.getCanonicalLocales(pack.locale)[0], pack.locale);
    for (const key of Object.keys(arabic)) assert.ok(Object.hasOwn(pack, key), `${pack.locale}: ${key}`);
    for (const key of new Set([...labelKeys, ...Object.keys(arabic.ui)])) {
      assert.ok(pack.ui[key]?.trim(), `${pack.locale}: ${key}`);
    }
    for (const key of retiredLabels) assert.equal(Object.hasOwn(pack.ui, key), false, `${pack.locale}: ${key}`);
    for (const key of ["months", "hijriMonths", "weekdays", "weekdayShort"]) {
      assert.equal(pack[key].length, arabic[key].length, `${pack.locale}: ${key}`);
      assert.ok(pack[key].every((name) => name.trim()), `${pack.locale}: ${key}`);
    }
    assert.ok(pack.zones["abu-dhabi"], pack.locale);
  }
});

test("T-CAL-020 and T-CLK-006 localize prayer adjustments and prayer-linked alarms", () => {
  const english = prayerSettingsMessagesFor("en-US");
  for (const { locale } of LOCALES) {
    const pack = prayerSettingsMessagesFor(locale);
    if (locale !== "en-US") assert.notEqual(pack, english, locale);
    assert.deepEqual(Object.keys(pack).sort(), Object.keys(english).sort(), locale);
    for (const [key, label] of Object.entries(pack)) {
      assert.ok(label.trim(), `${locale}: ${key}`);
      assert.deepEqual(label.match(/\{\w+\}/g)?.sort(), english[key].match(/\{\w+\}/g)?.sort(), `${locale}: ${key}`);
    }
  }
});

test("T-UI-013 and T-UI-014 provide display settings labels in every bundled locale", () => {
  const markup = readFileSync(new URL("../../app/index.html", import.meta.url), "utf8");
  const messageKeys = new Set(["applied", ...Array.from(
    markup.matchAll(/data-display-settings-message="(\w+)"/g), ([, key]) => key,
  )]);
  for (const { locale, direction } of LOCALES) {
    const pack = displaySettingsMessagesFor(locale);
    assert.equal(pack.locale, locale);
    assert.equal(pack.direction, direction, locale);
    assert.deepEqual(new Set(Object.keys(pack.messages)), messageKeys, locale);
    for (const key of messageKeys) assert.ok(pack.messages[key].trim(), `${locale}: ${key}`);
  }
});
