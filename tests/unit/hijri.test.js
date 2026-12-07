import assert from "node:assert/strict";
import test from "node:test";
import { gregorianToOrdinal, ordinalToGregorian } from "../../app/js/calendar/gregorian.js";
import {
  createHijriGrid,
  hijriToOrdinal,
  MAX_HIJRI_YEAR,
  MIN_HIJRI_YEAR,
  ordinalToHijri,
  shiftHijriMonth,
} from "../../app/js/calendar/hijri.js";

test("T-CAL-002 matches the epoch and dated fixtures from the source Hijri calendar", () => {
  // The Ramadan and Shawwal dates in the earlier source also match the v5 tabular calculation.
  const fixtures = [
    { hijri: { year: 1, month: 1, day: 1 }, gregorian: { year: 622, month: 7, day: 19 } },
    { hijri: { year: 1446, month: 9, day: 1 }, gregorian: { year: 2025, month: 3, day: 1 } },
    { hijri: { year: 1447, month: 9, day: 1 }, gregorian: { year: 2026, month: 2, day: 18 } },
    { hijri: { year: 1447, month: 10, day: 1 }, gregorian: { year: 2026, month: 3, day: 20 } },
  ];

  assert.equal(hijriToOrdinal(fixtures[0].hijri), 1948440);
  for (const { hijri, gregorian } of fixtures) {
    assert.deepEqual(ordinalToGregorian(hijriToOrdinal(hijri)), gregorian);
    assert.deepEqual(ordinalToHijri(gregorianToOrdinal(gregorian)), hijri);
  }
});

test("T-CAL-002 implements the v5 civil tabular leap pattern over a 30-year cycle", () => {
  // eisaShamsi/hijri-calendar@a35b13f8f78ccd08ba5496b59eb261e6a683654c tests/hijri.test.js lines 205–215.
  const leapYears = [2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29];
  const firstDay = year => hijriToOrdinal({ year, month: 1, day: 1 });

  for (let year = 1; year <= 30; year += 1) {
    assert.equal(firstDay(year + 1) - firstDay(year), leapYears.includes(year) ? 355 : 354);
  }
  assert.equal(firstDay(31) - firstDay(1), 10631);
  assert.equal(firstDay(61) - firstDay(31), 10631);
});

test("T-CAL-002 places the extra day in cycle year 16 after the common year 15", () => {
  const fixtures = [
    { hijri: { year: 1485, month: 12, day: 29 }, gregorian: { year: 2063, month: 4, day: 28 } },
    { hijri: { year: 1486, month: 1, day: 1 }, gregorian: { year: 2063, month: 4, day: 29 } },
    { hijri: { year: 1486, month: 12, day: 30 }, gregorian: { year: 2064, month: 4, day: 17 } },
    { hijri: { year: 1487, month: 1, day: 1 }, gregorian: { year: 2064, month: 4, day: 18 } },
  ];

  for (const { hijri, gregorian } of fixtures) {
    const ordinal = gregorianToOrdinal(gregorian);
    assert.equal(hijriToOrdinal(hijri), ordinal);
    assert.deepEqual(ordinalToHijri(ordinal), hijri);
  }
  assert.equal(hijriToOrdinal({ year: 1485, month: 12, day: 30 }), null);
});

test("T-CAL-002 builds full month grids at 29-day and 30-day boundaries", () => {
  const cases = [
    { year: 1447, month: 8, length: 29 },
    { year: 1447, month: 9, length: 30 },
    { year: 1447, month: 10, length: 29 },
    { year: 1485, month: 12, length: 29 },
    { year: 1486, month: 12, length: 30 },
  ];

  for (const { year, month, length } of cases) {
    const { weeks } = createHijriGrid({ year, month }, 0);
    assert.ok(weeks.every(week => week.length === 7));
    assert.deepEqual(
      weeks.flat().filter(day => day !== null),
      Array.from({ length }, (_, index) => index + 1),
      `${year}-${month}`,
    );
  }

  const lastDay = hijriToOrdinal({ year: 1447, month: 8, day: 29 });
  assert.deepEqual(ordinalToHijri(lastDay + 1), { year: 1447, month: 9, day: 1 });
});

test("T-CAL-004 shifts Hijri months and years through a year boundary within the supported range", () => {
  const dhuAlHijjah = { year: 1447, month: 12 };
  const muharram = { year: 1448, month: 1 };
  const firstMonth = { year: MIN_HIJRI_YEAR, month: 1 };
  const finalMonth = { year: MAX_HIJRI_YEAR, month: 12 };

  assert.deepEqual(shiftHijriMonth(dhuAlHijjah, 1), muharram);
  assert.deepEqual(shiftHijriMonth(muharram, -1), dhuAlHijjah);
  assert.deepEqual(shiftHijriMonth(dhuAlHijjah, 12), { year: 1448, month: 12 });
  assert.deepEqual(shiftHijriMonth(muharram, -12), { year: 1447, month: 1 });
  assert.equal(shiftHijriMonth(firstMonth, -1), null);
  assert.equal(shiftHijriMonth(finalMonth, 1), null);
  assert.equal(ordinalToHijri(hijriToOrdinal({ ...firstMonth, day: 1 }) - 1), null);
});

test("T-CAL-006 aligns Hijri headers and dates for each starting weekday", () => {
  const ramadan = { year: 1447, month: 9 };
  const columnsForWednesday = [3, 2, 1, 0, 6, 5, 4];

  for (const [firstWeekday, expectedColumn] of columnsForWednesday.entries()) {
    const { weekdays, weeks } = createHijriGrid(ramadan, firstWeekday);

    assert.equal(weekdays[0], firstWeekday);
    assert.equal(weekdays[expectedColumn], 3);
    assert.equal(weeks[0].indexOf(1), expectedColumn);
  }
});
