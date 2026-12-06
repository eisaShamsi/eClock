import { createMonthGrid, isCalendarMonth, shiftCalendarMonth } from "./shared.js";

export const MIN_GREGORIAN_YEAR = 1;
export const MAX_GREGORIAN_YEAR = 9999;

const ORDINAL_AT_UNIX_EPOCH = 2440588;
const MILLISECONDS_PER_DAY = 86_400_000;

function utcDate(year, month, day) {
  // setUTCFullYear preserves Gregorian years 1–99.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

// Accept clock dates beyond the Gregorian display range so Hijri can project them.
export function gregorianCivilOrdinal({ year, month, day }) {
  if (!isCalendarMonth(year, month, MIN_GREGORIAN_YEAR, Infinity)
      || !Number.isInteger(day) || day < 1 || day > 31) return null;

  const date = utcDate(year, month, day);
  if (date.getUTCMonth() !== month - 1) return null;

  return ORDINAL_AT_UNIX_EPOCH + date.getTime() / MILLISECONDS_PER_DAY;
}

export function gregorianToOrdinal(date) {
  return date.year <= MAX_GREGORIAN_YEAR ? gregorianCivilOrdinal(date) : null;
}

export const MIN_GREGORIAN_ORDINAL = gregorianToOrdinal({ year: MIN_GREGORIAN_YEAR, month: 1, day: 1 });
export const MAX_GREGORIAN_ORDINAL = gregorianToOrdinal({ year: MAX_GREGORIAN_YEAR, month: 12, day: 31 });

export function ordinalToGregorian(ordinal) {
  if (!Number.isSafeInteger(ordinal) || ordinal < MIN_GREGORIAN_ORDINAL || ordinal > MAX_GREGORIAN_ORDINAL) {
    return null;
  }
  return civilOrdinalToGregorian(ordinal);
}

// The Hijri calendar extends beyond the Gregorian month browser's upper limit.
export function civilOrdinalToGregorian(ordinal) {
  if (!Number.isSafeInteger(ordinal) || ordinal < MIN_GREGORIAN_ORDINAL) return null;
  const date = new Date((ordinal - ORDINAL_AT_UNIX_EPOCH) * MILLISECONDS_PER_DAY);
  if (!Number.isFinite(date.getTime())) return null;
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function createGregorianGrid({ year, month }, firstWeekday) {
  const firstOrdinal = gregorianToOrdinal({ year, month, day: 1 });
  if (firstOrdinal === null) throw new RangeError("Invalid Gregorian month");

  const monthLength = utcDate(year, month + 1, 0).getUTCDate();
  return createMonthGrid(firstOrdinal, monthLength, firstWeekday);
}

export function shiftGregorianMonth(date, offsetMonths) {
  return shiftCalendarMonth(date, offsetMonths, MIN_GREGORIAN_YEAR, MAX_GREGORIAN_YEAR);
}
