import { gregorianCivilOrdinal } from "./gregorian.js";
import { weekdayFromOrdinal } from "./shared.js";

const DAYS_PER_WEEK = 7;
const MILLISECONDS_PER_DAY = 86_400_000;
const UNIX_EPOCH = gregorianCivilOrdinal({ year: 1970, month: 1, day: 1 });

function startOfWeek(ordinal, firstWeekday) {
  return ordinal - ((weekdayFromOrdinal(ordinal) - firstWeekday + DAYS_PER_WEEK) % DAYS_PER_WEEK);
}

export function numberedWeek(ordinal, firstWeekday) {
  const weekStart = startOfWeek(ordinal, firstWeekday);
  // The fourth day selects the week-year, so its first week always contains 4 January.
  const weekYear = new Date((weekStart + 3 - UNIX_EPOCH) * MILLISECONDS_PER_DAY).getUTCFullYear();
  const januaryFourth = UNIX_EPOCH + new Date(0).setUTCFullYear(weekYear, 0, 4) / MILLISECONDS_PER_DAY;
  return 1 + (weekStart - startOfWeek(januaryFourth, firstWeekday)) / DAYS_PER_WEEK;
}
