import assert from "node:assert/strict";
import test from "node:test";
import { gregorianCivilOrdinal } from "../../app/js/calendar/gregorian.js";
import { hijriToOrdinal } from "../../app/js/calendar/hijri.js";
import {
  formatInternationalDate,
  formatInternationalDay,
  INTERNATIONAL_CALENDARS,
  supportsInternationalCalendar,
} from "../../app/js/calendar/international.js";
import { CALENDAR_MODES, getSelectableCalendarModes } from "../../app/js/calendar/modes.js";
import { createCalendarState } from "../../app/js/calendar/state.js";

function ordinal(year, month, day) {
  return gregorianCivilOrdinal({ year, month, day });
}

test("Intl calendars are secondary choices beside the four original modes", () => {
  const selectable = getSelectableCalendarModes();
  for (const mode of ["gregory", "hijri", "gregory-hijri", "hijri-gregory"]) {
    assert.ok(selectable.includes(mode), mode);
  }
  for (const secondary of INTERNATIONAL_CALENDARS) {
    assert.equal(CALENDAR_MODES[secondary], undefined);
    for (const primary of ["gregory", "hijri"]) {
      const mode = `${primary}-${secondary}`;
      assert.deepEqual(CALENDAR_MODES[mode], { primary, secondary });
      assert.equal(selectable.includes(mode), supportsInternationalCalendar(secondary));
    }
  }
});

test("Intl formatting distinguishes the Chinese intercalary month and Japanese era boundary", () => {
  const regular = ordinal(2023, 2, 20);
  const intercalary = ordinal(2023, 3, 22);
  assert.equal(formatInternationalDay(regular, "chinese", "en-US", "latn"), "1");
  assert.equal(formatInternationalDay(intercalary, "chinese", "en-US", "latn"), "1");
  assert.notEqual(
    formatInternationalDate(regular, "chinese", "en-US", "latn"),
    formatInternationalDate(intercalary, "chinese", "en-US", "latn"),
  );
  assert.match(formatInternationalDate(ordinal(2019, 4, 30), "japanese", "en-US", "latn"), /31 Heisei/u);
  assert.match(formatInternationalDate(ordinal(2019, 5, 1), "japanese", "en-US", "latn"), /1 Reiwa/u);
});

test("Intl day digits follow the display preference for the same civil day", () => {
  const nowruz = ordinal(2024, 3, 20);
  assert.equal(formatInternationalDay(nowruz, "persian", "fa", "latn"), "1");
  assert.equal(formatInternationalDay(nowruz, "persian", "fa", "arab"), "١");
  assert.equal(formatInternationalDay(nowruz, "persian", "fa", "arabext"), "۱");
  assert.equal(formatInternationalDate(null, "persian", "fa", "arabext"), null);
  assert.equal(formatInternationalDate(nowruz, "gregory", "fa", "latn"), null);
});

test("resolved calendar validation rejects a browser's silent fallback", async (t) => {
  const Original = Intl.DateTimeFormat;
  t.mock.method(Intl, "DateTimeFormat", class extends Original {
    constructor(locale, options) {
      super(locale, options?.calendar === "hebrew" ? { ...options, calendar: "gregory" } : options);
    }
  });

  const mock = await import("../../app/js/calendar/international.js?mock-fallback");
  assert.equal(mock.supportsInternationalCalendar("hebrew"), false);
  assert.equal(mock.formatInternationalDate(ordinal(2026, 12, 4), "hebrew", "en", "latn"), null);
});

test("secondary cell ordinals stay attached to physical days in an adjusted Hijri grid", () => {
  const calendar = createCalendarState();
  const gregorianToday = { year: 2024, month: 3, day: 20 };
  calendar.setToday(gregorianToday);
  calendar.setCalendar("hijri-persian", 1);
  const view = calendar.getView(1);
  assert.equal(view.calendarSystem, "hijri");
  assert.equal(view.secondarySystem, "persian");

  const firstCivilDay = hijriToOrdinal({ year: view.year, month: view.month, day: 1 }) - 1;
  for (const [row, days] of view.weeks.entries()) {
    for (const [column, day] of days.entries()) {
      const secondary = view.secondaryWeeks[row][column];
      assert.deepEqual(secondary, day === null ? null : { ordinal: firstCivilDay + day - 1 });
      if (day !== null && day === view.todayDay) {
        assert.equal(secondary.ordinal, gregorianCivilOrdinal(gregorianToday));
        assert.equal(formatInternationalDay(secondary.ordinal, "persian", "en", "latn"), "1");
      }
    }
  }
});

test("Gregorian week numbers use the civil row start across a year boundary", () => {
  const calendar = createCalendarState();
  calendar.setToday({ year: 2021, month: 1, day: 1 });
  const view = calendar.getView(1);
  assert.deepEqual(view.weekNumbers, [53, 1, 2, 3, 4]);
  assert.equal(calendar.getView(1), view);
});
