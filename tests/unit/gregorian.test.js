import assert from "node:assert/strict";
import test from "node:test";
import { createGregorianGrid, shiftGregorianMonth } from "../../app/js/calendar/gregorian.js";

test("T-CAL-001 fills every day in Gregorian months of 28, 29, 30, and 31 days", () => {
  const cases = [
    { year: 1900, month: 2, length: 28 },
    { year: 2000, month: 2, length: 29 },
    { year: 2024, month: 2, length: 29 },
    { year: 2026, month: 4, length: 30 },
    { year: 2026, month: 3, length: 31 },
    { year: 2100, month: 2, length: 28 },
  ];

  for (const { year, month, length } of cases) {
    const { weekdays, weeks } = createGregorianGrid({ year, month }, 0);
    assert.deepEqual(weekdays, [0, 1, 2, 3, 4, 5, 6]);
    assert.ok(weeks.every(week => week.length === 7));
    assert.deepEqual(
      weeks.flat().filter(day => day !== null),
      Array.from({ length }, (_, index) => index + 1),
      `${year}-${month}`,
    );
  }
});

test("T-CAL-001 places February 2024 on the correct weekdays with only boundary padding", () => {
  const { weeks } = createGregorianGrid({ year: 2024, month: 2 }, 0);

  assert.deepEqual(weeks, [
    [null, null, null, null, 1, 2, 3],
    [4, 5, 6, 7, 8, 9, 10],
    [11, 12, 13, 14, 15, 16, 17],
    [18, 19, 20, 21, 22, 23, 24],
    [25, 26, 27, 28, 29, null, null],
  ]);
});

test("T-CAL-006 aligns day cells and headings for all seven first weekdays", () => {
  const columnsForThursday = [4, 3, 2, 1, 0, 6, 5];

  for (const [firstWeekday, expectedColumn] of columnsForThursday.entries()) {
    const { weekdays, weeks } = createGregorianGrid({ year: 2024, month: 2 }, firstWeekday);

    assert.deepEqual(weekdays, [
      ...[0, 1, 2, 3, 4, 5, 6].slice(firstWeekday),
      ...[0, 1, 2, 3, 4, 5, 6].slice(0, firstWeekday),
    ]);
    assert.equal(weekdays[expectedColumn], 4);
    assert.equal(weeks[0].indexOf(1), expectedColumn);
    assert.equal(weeks.at(-1).indexOf(29), expectedColumn);
  }
});

test("T-CAL-004 moves by civil months through a year boundary and a DST transition month", () => {
  const december = { year: 2025, month: 12 };
  const january = { year: 2026, month: 1 };
  const march = { year: 2026, month: 3 };

  assert.deepEqual(shiftGregorianMonth(december, 1), january);
  assert.deepEqual(shiftGregorianMonth(january, -1), december);
  assert.deepEqual(shiftGregorianMonth(march, -1), { year: 2026, month: 2 });
  assert.deepEqual(shiftGregorianMonth(march, 1), { year: 2026, month: 4 });
  assert.deepEqual(shiftGregorianMonth(march, -12), { year: 2025, month: 3 });
  assert.deepEqual(shiftGregorianMonth(march, 12), { year: 2027, month: 3 });
});

test("T-CAL-004 treats the first and final Gregorian months as hard bounds", () => {
  const firstMonth = { year: 1, month: 1 };
  const finalMonth = { year: 9999, month: 12 };

  assert.equal(shiftGregorianMonth(firstMonth, -1), null);
  assert.equal(shiftGregorianMonth(firstMonth, -12), null);
  assert.equal(shiftGregorianMonth(finalMonth, 1), null);
  assert.equal(shiftGregorianMonth(finalMonth, 12), null);
  assert.deepEqual(shiftGregorianMonth(firstMonth, 1), { year: 1, month: 2 });
  assert.deepEqual(shiftGregorianMonth(finalMonth, -1), { year: 9999, month: 11 });

  const { weeks } = createGregorianGrid(firstMonth, 0);
  assert.equal(weeks[0][1], 1);
});
