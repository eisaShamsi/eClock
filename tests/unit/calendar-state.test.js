import assert from "node:assert/strict";
import test from "node:test";
import { gregorianCivilOrdinal } from "../../app/js/calendar/gregorian.js";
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

function secondaryOn(view, day) {
  const index = view.weeks.flat().indexOf(day);
  assert.notEqual(index, -1);
  return view.secondaryWeeks.flat()[index];
}

test("a selected civil day stays fixed as today changes and browsing keeps the preview", () => {
  const calendar = createCalendarState();
  const day = { year: 2026, month: 1, day: 15 };
  const ordinal = gregorianCivilOrdinal(day);
  assert.equal(calendar.selectDay(ordinal), false);

  calendar.setToday({ year: 2026, month: 1, day: 31 });
  const view = assertView(calendar, 2026, 1, 31);
  assert.equal(calendar.selectDay(view.firstOrdinal - 1), false);
  assert.equal(calendar.selectDay(ordinal), true);
  assert.equal(calendar.getView(0), view);
  assert.equal(calendar.selectedOrdinal, ordinal);
  assert.deepEqual(calendar.selectedDate, day);

  calendar.setToday({ year: 2026, month: 2, day: 1 });
  assertView(calendar, 2026, 1, null);
  assert.equal(calendar.navigate(1), true);
  assertView(calendar, 2026, 2, 1);
  assert.deepEqual(calendar.selectedDate, day);

  calendar.returnToToday();
  assert.equal(calendar.selectedOrdinal, null);
  assert.equal(calendar.selectedDate, null);
  assertView(calendar, 2026, 2, 1);
});

test("the Hijri primary grid selects its adjusted civil day and keeps it when switching modes", () => {
  const calendar = createCalendarState();
  const today = { year: 2026, month: 2, day: 18 };
  const ordinal = gregorianCivilOrdinal(today);
  calendar.setToday(today);
  calendar.setCalendar("hijri-gregory", 1);
  const hijri = calendar.getView(6);
  assert.equal(hijri.firstOrdinal + hijri.todayDay - 1, ordinal);
  assert.equal(calendar.selectDay(ordinal), true);
  assert.deepEqual(calendar.selectedDate, today);

  calendar.setCalendar("gregory-hijri", -1);
  const gregory = assertView(calendar, 2026, 2, 18);
  assert.equal(gregory.firstOrdinal + gregory.todayDay - 1, calendar.selectedOrdinal);
});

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
  calendar.setToday({ year: 2063, month: 4, day: 28 });
  calendar.setCalendar("hijri");
  const commonMonth = assertView(calendar, 1485, 12, 29);
  assert.ok(!commonMonth.weeks.flat().includes(30));

  assert.equal(calendar.navigate(1), true);
  assertView(calendar, 1486, 1, null);
  assert.equal(calendar.navigate(-1), true);
  assert.deepEqual(assertView(calendar, 1485, 12, 29), commonMonth);

  assert.equal(calendar.navigate(12), true);
  const leapMonth = assertView(calendar, 1486, 12, null);
  assert.ok(leapMonth.weeks.flat().includes(30));
  assert.equal(calendar.navigate(-12), true);
  assert.deepEqual(assertView(calendar, 1485, 12, 29), commonMonth);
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

test("Gregorian-primary mode pairs every occupied cell with a Hijri date across the Ramadan and Shawwal boundary", () => {
  const calendar = createCalendarState();
  calendar.setToday(civilDate("2026-03-19T20:00:00Z"));
  calendar.setCalendar("gregory-hijri");

  const march = assertView(calendar, 2026, 3, 20);
  assert.equal(march.calendarSystem, "gregory");
  assert.equal(march.secondarySystem, "hijri");
  assert.deepEqual(
    march.secondaryWeeks.map(week => week.map(date => date === null)),
    march.weeks.map(week => week.map(day => day === null)),
  );
  assert.deepEqual(secondaryOn(march, 19), { year: 1447, month: 9, day: 30 });
  assert.deepEqual(secondaryOn(march, 20), { year: 1447, month: 10, day: 1 });
  assert.deepEqual(secondaryOn(march, 21), { year: 1447, month: 10, day: 2 });
});

test("Hijri adjustment changes the paired dates while preserving the selected-zone Gregorian day", () => {
  const calendar = createCalendarState();
  const dubaiMidnight = "2026-02-17T20:00:00Z";
  calendar.setToday(civilDate(dubaiMidnight));
  assert.equal(civilDate(dubaiMidnight, "device").day, 17);

  const cases = [
    [-1, [[8, 28], [8, 29], [9, 1]]],
    [1, [[9, 1], [9, 2], [9, 3]]],
    [0, [[8, 29], [9, 1], [9, 2]]],
  ];
  for (const [adjustment, dates] of cases) {
    calendar.setCalendar("gregory-hijri", adjustment);
    const february = assertView(calendar, 2026, 2, 18);
    assert.deepEqual(
      [17, 18, 19].map(day => secondaryOn(february, day)),
      dates.map(([month, day]) => ({ year: 1447, month, day })),
    );
  }
});

test("Hijri-primary mode aligns adjusted weekdays and the same Gregorian date under its today marker", () => {
  const calendar = createCalendarState();
  const february18 = { year: 2026, month: 2, day: 18 };
  calendar.setToday(february18);

  calendar.setCalendar("hijri-gregory", 1);
  const advanced = assertView(calendar, 1447, 9, 2);
  assert.equal(advanced.calendarSystem, "hijri");
  assert.equal(advanced.secondarySystem, "gregory");
  assert.equal(advanced.weeks[0][2], 1);
  assert.deepEqual(secondaryOn(advanced, 1), { year: 2026, month: 2, day: 17 });
  assert.deepEqual(secondaryOn(advanced, advanced.todayDay), february18);

  calendar.setCalendar("hijri-gregory", -1);
  const delayed = assertView(calendar, 1447, 8, 29);
  assert.equal(delayed.weeks.at(-1)[3], 29);
  assert.deepEqual(secondaryOn(delayed, delayed.todayDay), february18);

  calendar.setCalendar("hijri-gregory", 0);
  const restored = assertView(calendar, 1447, 9, 1);
  assert.equal(restored.weeks[0][3], 1);
  assert.deepEqual(secondaryOn(restored, restored.todayDay), february18);

  calendar.setCalendar("hijri", -1);
  const single = assertView(calendar, 1447, 8, 29);
  assert.equal(single.secondarySystem, null);
  assert.equal(single.secondaryWeeks, null);
  calendar.setCalendar("gregory");
  assertView(calendar, 2026, 2, 18);
});

test("mixed modes navigate by their primary calendar and keep the adjustment when changing mode", () => {
  const calendar = createCalendarState();
  calendar.setToday(civilDate("2026-02-17T20:00:00Z"));
  calendar.setCalendar("hijri-gregory", 1);

  assert.equal(calendar.navigate(1), true);
  const shawwal = assertView(calendar, 1447, 10, null);
  assert.deepEqual(secondaryOn(shawwal, 1), { year: 2026, month: 3, day: 19 });
  assert.equal(calendar.navigate(12), true);
  assertView(calendar, 1448, 10, null);
  assert.equal(calendar.navigate(-12), true);
  assert.deepEqual(assertView(calendar, 1447, 10, null), shawwal);

  calendar.setCalendar("gregory-hijri");
  const march = assertView(calendar, 2026, 3, null);
  assert.deepEqual(secondaryOn(march, 19), { year: 1447, month: 10, day: 1 });
  assert.equal(calendar.navigate(1), true);
  assertView(calendar, 2026, 4, null);
  calendar.returnToToday();
  const february = assertView(calendar, 2026, 2, 18);
  assert.deepEqual(secondaryOn(february, 18), { year: 1447, month: 9, day: 2 });
});

test("changing the adjustment while browsing keeps the Hijri month and moves its paired first day", () => {
  const calendar = createCalendarState();
  calendar.setToday(civilDate("2026-02-17T20:00:00Z"));
  calendar.setCalendar("hijri-gregory");
  assert.equal(calendar.navigate(1), true);
  const unadjusted = assertView(calendar, 1447, 10, null);
  assert.deepEqual(secondaryOn(unadjusted, 1), { year: 2026, month: 3, day: 20 });

  calendar.setCalendar("hijri-gregory", -1);
  const delayed = assertView(calendar, 1447, 10, null);
  assert.deepEqual(secondaryOn(delayed, 1), { year: 2026, month: 3, day: 21 });
});
