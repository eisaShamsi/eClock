const MONTHS_PER_YEAR = 12;
const DAYS_PER_WEEK = 7;

export function isCalendarMonth(year, month, minYear, maxYear) {
  return Number.isInteger(year) && year >= minYear && year <= maxYear
    && Number.isInteger(month) && month >= 1 && month <= MONTHS_PER_YEAR;
}

export function weekdayFromOrdinal(ordinal) {
  // Civil ordinals are integer Julian day numbers. Sunday has index zero.
  return ((ordinal + 1) % DAYS_PER_WEEK + DAYS_PER_WEEK) % DAYS_PER_WEEK;
}

export function createMonthGrid(firstOrdinal, monthLength, firstWeekday) {
  if (!Number.isInteger(firstWeekday) || firstWeekday < 0 || firstWeekday >= DAYS_PER_WEEK) {
    throw new RangeError("Invalid first weekday");
  }

  const monthStart = weekdayFromOrdinal(firstOrdinal);
  const leadingCells = (monthStart - firstWeekday + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  const weekdays = Array.from({ length: DAYS_PER_WEEK }, (_, index) => (
    (firstWeekday + index) % DAYS_PER_WEEK
  ));

  const weeks = [];
  for (let weekStart = 1 - leadingCells; weekStart <= monthLength; weekStart += DAYS_PER_WEEK) {
    weeks.push(Array.from({ length: DAYS_PER_WEEK }, (_, index) => {
      const day = weekStart + index;
      return day >= 1 && day <= monthLength ? day : null;
    }));
  }

  return { weekdays, weeks };
}

export function shiftCalendarMonth({ year, month }, offsetMonths, minYear, maxYear) {
  if (!isCalendarMonth(year, month, minYear, maxYear) || !Number.isInteger(offsetMonths)) {
    return null;
  }

  const monthIndex = (year - minYear) * MONTHS_PER_YEAR + month - 1 + offsetMonths;
  const supportedMonths = (maxYear - minYear + 1) * MONTHS_PER_YEAR;
  if (monthIndex < 0 || monthIndex >= supportedMonths) return null;

  return {
    year: minYear + Math.floor(monthIndex / MONTHS_PER_YEAR),
    month: monthIndex % MONTHS_PER_YEAR + 1,
  };
}
