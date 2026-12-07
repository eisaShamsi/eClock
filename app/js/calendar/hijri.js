import { createMonthGrid, isCalendarMonth, shiftCalendarMonth } from "./shared.js";

export const MIN_HIJRI_YEAR = 1;
export const MAX_HIJRI_YEAR = 9999;

// Friday-epoch civil tabular method from Eisa Rashid ALSHAMSI's Hijri Calendar v5.
// https://github.com/eisaShamsi/hijri-calendar/blob/a35b13f8f78ccd08ba5496b59eb261e6a683654c/site/hijri.js#L3774-L3815
const YEARS_PER_CYCLE = 30;
const LEAP_YEARS = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);
export const MIN_HIJRI_ORDINAL = 1948440;
const MONTH_STARTS = Array.from({ length: 12 }, (_, elapsedMonths) => (
  29 * elapsedMonths + Math.ceil(elapsedMonths / 2)
));

function yearLength(year) {
  const yearInCycle = (year - 1) % YEARS_PER_CYCLE + 1;
  return LEAP_YEARS.has(yearInCycle) ? 355 : 354;
}

const CYCLE_YEAR_STARTS = [0];
for (let year = 1; year <= YEARS_PER_CYCLE; year++) {
  CYCLE_YEAR_STARTS.push(CYCLE_YEAR_STARTS[year - 1] + yearLength(year));
}
const DAYS_PER_CYCLE = CYCLE_YEAR_STARTS[YEARS_PER_CYCLE];

function yearStart(year) {
  const elapsedYears = year - 1;
  const elapsedCycles = Math.floor(elapsedYears / YEARS_PER_CYCLE);
  return elapsedCycles * DAYS_PER_CYCLE + CYCLE_YEAR_STARTS[elapsedYears % YEARS_PER_CYCLE];
}

function monthLength(year, month) {
  return month % 2 === 1 || (month === 12 && yearLength(year) === 355) ? 30 : 29;
}

export const MAX_HIJRI_ORDINAL = MIN_HIJRI_ORDINAL + yearStart(MAX_HIJRI_YEAR + 1) - 1;

export function hijriToOrdinal({ year, month, day }) {
  if (!isCalendarMonth(year, month, MIN_HIJRI_YEAR, MAX_HIJRI_YEAR)
      || !Number.isInteger(day) || day < 1 || day > monthLength(year, month)) return null;

  const dayOfYear = MONTH_STARTS[month - 1] + day;
  return MIN_HIJRI_ORDINAL + yearStart(year) + dayOfYear - 1;
}

export function ordinalToHijri(ordinal) {
  if (!Number.isSafeInteger(ordinal) || ordinal < MIN_HIJRI_ORDINAL || ordinal > MAX_HIJRI_ORDINAL) {
    return null;
  }

  const elapsedDays = ordinal - MIN_HIJRI_ORDINAL;
  const elapsedCycles = Math.floor(elapsedDays / DAYS_PER_CYCLE);
  const dayInCycle = elapsedDays % DAYS_PER_CYCLE;
  const yearIndex = CYCLE_YEAR_STARTS.findIndex((start) => start > dayInCycle) - 1;
  const year = elapsedCycles * YEARS_PER_CYCLE + yearIndex + 1;
  const dayIndex = dayInCycle - CYCLE_YEAR_STARTS[yearIndex];
  const monthIndex = MONTH_STARTS.findLastIndex((start) => start <= dayIndex);

  return { year, month: monthIndex + 1, day: dayIndex - MONTH_STARTS[monthIndex] + 1 };
}

export function createHijriGrid({ year, month }, firstWeekday) {
  const firstOrdinal = hijriToOrdinal({ year, month, day: 1 });
  if (firstOrdinal === null) throw new RangeError("Invalid Hijri month");

  return createMonthGrid(firstOrdinal, monthLength(year, month), firstWeekday);
}

export function shiftHijriMonth(date, offsetMonths) {
  return shiftCalendarMonth(date, offsetMonths, MIN_HIJRI_YEAR, MAX_HIJRI_YEAR);
}
