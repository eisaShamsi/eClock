import assert from "node:assert/strict";
import test from "node:test";
import { gregorianCivilOrdinal } from "../../app/js/calendar/gregorian.js";
import { numberedWeek } from "../../app/js/calendar/weeks.js";

function week(year, month, day, firstWeekday) {
  return numberedWeek(gregorianCivilOrdinal({ year, month, day }), firstWeekday);
}

test("Monday-first numbers follow ISO week-year transitions", () => {
  assert.equal(week(2020, 12, 28, 1), 53);
  assert.equal(week(2021, 1, 3, 1), 53);
  assert.equal(week(2021, 1, 4, 1), 1);
  assert.equal(week(2024, 12, 30, 1), 1);
});

test("the week containing 4 January is first for every chosen starting weekday", () => {
  for (let firstWeekday = 0; firstWeekday < 7; firstWeekday += 1) {
    assert.equal(week(2021, 1, 4, firstWeekday), 1);
    assert.equal(week(2021, 1, 11, firstWeekday), 2);
  }
  assert.equal(week(2021, 1, 1, 6), 52);
  assert.equal(week(2021, 1, 2, 6), 1);
  assert.equal(week(1, 1, 1, 4), 53);
});
