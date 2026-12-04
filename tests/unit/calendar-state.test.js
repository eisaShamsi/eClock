import assert from "node:assert/strict";
import test from "node:test";
import { createCalendarState } from "../../app/js/calendar/state.js";
import { createClockProjector } from "../../app/js/clock/format.js";

const projectClock = createClockProjector({ resolveDeviceZone: () => "America/Los_Angeles" });
const preferences = {
  locale: "ar",
  numberingSystem: "arab",
  hourCycle: "h23",
  showSeconds: true,
};

function civilDate(isoDate, timeZoneChoice = "Asia/Dubai") {
  return projectClock(Date.parse(isoDate), { ...preferences, timeZoneChoice }).gregorianDate;
}

function assertView(calendar, year, month, todayDay, firstWeekday = 0) {
  const view = calendar.getView(firstWeekday);
  assert.deepEqual(
    { year: view.year, month: view.month, todayDay: view.todayDay },
    { year, month, todayDay },
  );
  if (todayDay !== null) {
    assert.equal(view.weeks.flat().filter(day => day === todayDay).length, 1);
  }
  return view;
}

test("T-CAL-003 updates the today marker at Dubai midnight while the device is still on the prior day", () => {
  const calendar = createCalendarState();
  const before = "2026-01-01T19:59:59Z";
  const after = "2026-01-01T20:00:00Z";

  assert.equal(calendar.getView(0), null);
  assert.equal(civilDate(after, "device").day, 1);

  calendar.setToday(civilDate(before));
  assertView(calendar, 2026, 1, 1);
  calendar.setToday(civilDate(after));
  assertView(calendar, 2026, 1, 2);
});

test("T-CAL-003 follows today across a selected-zone month and year boundary", () => {
  const calendar = createCalendarState();
  const before = "2025-12-31T19:59:59Z";
  const after = "2025-12-31T20:00:00Z";

  assert.deepEqual(civilDate(after, "device"), { year: 2025, month: 12, day: 31 });
  calendar.setToday(civilDate(before));
  assertView(calendar, 2025, 12, 31);
  calendar.setToday(civilDate(after));
  assertView(calendar, 2026, 1, 1);
});

test("T-CAL-003 updates the marker in a browsed month without changing that month", () => {
  const calendar = createCalendarState();
  calendar.setToday({ year: 2025, month: 12, day: 31 });
  assert.equal(calendar.navigate(1), true);
  assertView(calendar, 2026, 1, null);

  calendar.setToday({ year: 2026, month: 1, day: 1 });
  assertView(calendar, 2026, 1, 1);
  calendar.setToday({ year: 2026, month: 2, day: 1 });
  assertView(calendar, 2026, 1, null);
});

test("T-CAL-004 previous and next month and year actions recover the same calendar grid", () => {
  const calendar = createCalendarState();
  calendar.setToday({ year: 2025, month: 12, day: 31 });
  const december = assertView(calendar, 2025, 12, 31);

  assert.equal(calendar.navigate(1), true);
  assertView(calendar, 2026, 1, null);
  assert.equal(calendar.navigate(-1), true);
  assert.deepEqual(assertView(calendar, 2025, 12, 31), december);

  assert.equal(calendar.navigate(-12), true);
  assertView(calendar, 2024, 12, null);
  assert.equal(calendar.navigate(12), true);
  assert.deepEqual(assertView(calendar, 2025, 12, 31), december);
});

test("T-CAL-004 disables only the actions that cross the calendar bounds", () => {
  const calendar = createCalendarState();
  calendar.setToday({ year: 1, month: 1, day: 1 });
  const start = assertView(calendar, 1, 1, 1);

  assert.equal(start.canPreviousMonth, false);
  assert.equal(start.canPreviousYear, false);
  assert.equal(start.canNextMonth, true);
  assert.equal(start.canNextYear, true);
  assert.equal(calendar.navigate(-1), false);
  assert.equal(calendar.navigate(-12), false);
  assertView(calendar, 1, 1, 1);

  calendar.setToday({ year: 9999, month: 12, day: 31 });
  const end = assertView(calendar, 9999, 12, 31);

  assert.equal(end.canPreviousMonth, true);
  assert.equal(end.canPreviousYear, true);
  assert.equal(end.canNextMonth, false);
  assert.equal(end.canNextYear, false);
  assert.equal(calendar.navigate(1), false);
  assert.equal(calendar.navigate(12), false);
  assertView(calendar, 9999, 12, 31);
});

test("T-CAL-005 keeps browsed months through midnight until one Today action restores following", () => {
  const calendar = createCalendarState();
  const firstWeekday = 6;

  calendar.setToday(civilDate("2025-12-31T19:59:59Z"));
  assert.equal(calendar.navigate(-12), true);
  calendar.setToday(civilDate("2025-12-31T20:00:00Z"));
  assertView(calendar, 2024, 12, null, firstWeekday);

  calendar.returnToToday();
  assert.deepEqual(
    assertView(calendar, 2026, 1, 1, firstWeekday).weekdays,
    [6, 0, 1, 2, 3, 4, 5],
  );

  calendar.setToday(civilDate("2026-01-31T20:00:00Z"));
  assertView(calendar, 2026, 2, 1, firstWeekday);
});

test("T-CAL-006 changing the first weekday rearranges the view while retaining today", () => {
  const calendar = createCalendarState();
  calendar.setToday({ year: 2024, month: 2, day: 29 });

  const sunday = assertView(calendar, 2024, 2, 29, 0);
  const saturday = assertView(calendar, 2024, 2, 29, 6);

  assert.equal(sunday.weeks.at(-1)[4], 29);
  assert.equal(saturday.weeks.at(-1)[5], 29);
  assert.equal(saturday.weekdays[0], 6);
});

test("T-CAL-003 follows the Hijri month at Dubai midnight while the device is still on the previous day", () => {
  const calendar = createCalendarState();
  const before = "2026-02-17T19:59:59Z";
  const after = "2026-02-17T20:00:00Z";

  calendar.setToday(civilDate(before));
  calendar.setCalendar("hijri");
  assert.equal(assertView(calendar, 1447, 8, 29).calendarSystem, "hijri");
  assert.deepEqual(civilDate(after, "device"), { year: 2026, month: 2, day: 17 });

  calendar.setToday(civilDate(after));
  const ramadan = assertView(calendar, 1447, 9, 1, 6);
  assert.equal(ramadan.calendarSystem, "hijri");
  assert.equal(ramadan.weekdays[0], 6);
  assert.equal(ramadan.weeks[0][4], 1);
});

test("T-CAL-004 navigates Hijri months and years while preserving the displayed day marker", () => {
  const calendar = createCalendarState();
  calendar.setToday({ year: 2063, month: 4, day: 29 });
  calendar.setCalendar("hijri");
  const leapMonth = assertView(calendar, 1485, 12, 30);

  assert.equal(calendar.navigate(1), true);
  assertView(calendar, 1486, 1, null);
  assert.equal(calendar.navigate(-1), true);
  assert.deepEqual(assertView(calendar, 1485, 12, 30), leapMonth);

  assert.equal(calendar.navigate(12), true);
  const commonMonth = assertView(calendar, 1486, 12, null);
  assert.ok(commonMonth.weeks.flat().includes(29));
  assert.ok(!commonMonth.weeks.flat().includes(30));
  assert.equal(calendar.navigate(-12), true);
  assert.deepEqual(assertView(calendar, 1485, 12, 30), leapMonth);
});

test("T-CAL-005 switches a browsed month using its first civil day and restores today's selected-zone month", () => {
  const calendar = createCalendarState();
  const firstWeekday = 6;
  calendar.setToday(civilDate("2026-02-17T20:00:00Z"));
  assert.equal(calendar.navigate(1), true);
  assert.equal(assertView(calendar, 2026, 3, null, firstWeekday).calendarSystem, "gregory");

  // March 1, 2026 is in Ramadan 1447, whereas March 20 is in Shawwal.
  calendar.setCalendar("hijri");
  assert.equal(assertView(calendar, 1447, 9, 1, firstWeekday).calendarSystem, "hijri");
  calendar.setCalendar("gregory");
  assertView(calendar, 2026, 3, null, firstWeekday);
  calendar.setCalendar("hijri");

  calendar.setToday(civilDate("2026-03-19T20:00:00Z"));
  assertView(calendar, 1447, 9, null, firstWeekday);
  calendar.returnToToday();
  const shawwal = assertView(calendar, 1447, 10, 1, firstWeekday);
  assert.equal(shawwal.weekdays[0], firstWeekday);

  calendar.setCalendar("gregory");
  assert.equal(assertView(calendar, 2026, 3, 20, firstWeekday).calendarSystem, "gregory");
});
