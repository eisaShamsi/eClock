import {
  civilOrdinalToGregorian,
  createGregorianGrid,
  gregorianCivilOrdinal,
  gregorianToOrdinal,
  MAX_GREGORIAN_ORDINAL,
  MIN_GREGORIAN_ORDINAL,
  ordinalToGregorian,
  shiftGregorianMonth,
} from "./gregorian.js";
import {
  hijriToOrdinal,
  MAX_HIJRI_ORDINAL,
  MIN_HIJRI_ORDINAL,
  shiftHijriMonth,
} from "./hijri.js";
import { supportsInternationalCalendar } from "./international.js";
import { CALENDAR_MODES, hijriDateOnCivilDay, isHijriAdjustment } from "./modes.js";
import { createMonthGrid, weekdayFromOrdinal } from "./shared.js";
import { numberedWeek } from "./weeks.js";

function hijriCivilDay(date, adjustment) {
  const ordinal = hijriToOrdinal(date);
  return ordinal === null ? null : ordinal - adjustment;
}

function createAdjustedHijriGrid(month, firstWeekday, adjustment) {
  const firstOrdinal = hijriCivilDay({ ...month, day: 1 }, adjustment);
  const nextMonth = shiftHijriMonth(month, 1);
  const afterLastOrdinal = nextMonth
    ? hijriCivilDay({ ...nextMonth, day: 1 }, adjustment)
    : MAX_HIJRI_ORDINAL - adjustment + 1;
  return createMonthGrid(firstOrdinal, afterLastOrdinal - firstOrdinal, firstWeekday);
}

const CALENDARS = {
  gregory: {
    toCivilDay: gregorianToOrdinal,
    dateOnCivilDay: ordinalToGregorian,
    firstOrdinal: MIN_GREGORIAN_ORDINAL,
    lastOrdinal: MAX_GREGORIAN_ORDINAL,
    createGrid: createGregorianGrid,
    shiftMonth: shiftGregorianMonth,
  },
  hijri: {
    toCivilDay: hijriCivilDay,
    dateOnCivilDay: hijriDateOnCivilDay,
    firstOrdinal: MIN_HIJRI_ORDINAL,
    lastOrdinal: MAX_HIJRI_ORDINAL,
    createGrid: createAdjustedHijriGrid,
    shiftMonth: shiftHijriMonth,
  },
};

export function createCalendarState() {
  let calendarMode = "gregory";
  let hijriAdjustment = 0;
  let gregorianToday = null;
  let todayOrdinal = null;
  let today = null;
  let browsedOrdinal = null;
  let selection = null;
  let cachedView = null;

  function setToday({ year, month, day }) {
    if (gregorianToday?.year === year && gregorianToday.month === month && gregorianToday.day === day) {
      return;
    }

    gregorianToday = { year, month, day };
    todayOrdinal = gregorianCivilOrdinal(gregorianToday);
    const { primary } = CALENDAR_MODES[calendarMode];
    today = CALENDARS[primary].dateOnCivilDay(todayOrdinal, hijriAdjustment);
  }

  function browsedDate(system, adjustment) {
    const calendar = CALENDARS[system];
    const offset = system === "hijri" ? adjustment : 0;
    // Clip the destination view while preserving the original browsed anchor.
    const ordinal = Math.min(
      calendar.lastOrdinal - offset,
      Math.max(calendar.firstOrdinal - offset, browsedOrdinal),
    );
    return calendar.dateOnCivilDay(ordinal, adjustment);
  }

  function setCalendar(mode, adjustment = hijriAdjustment) {
    if (!Object.hasOwn(CALENDAR_MODES, mode) || !isHijriAdjustment(adjustment)
        || (calendarMode === mode && hijriAdjustment === adjustment)) {
      return false;
    }

    const { primary } = CALENDAR_MODES[mode];
    if (browsedOrdinal !== null && primary === "hijri" && CALENDAR_MODES[calendarMode].primary === primary
        && hijriAdjustment !== adjustment) {
      const before = browsedDate(primary, hijriAdjustment);
      const after = browsedDate(primary, adjustment);
      if (before.year !== after.year || before.month !== after.month) {
        browsedOrdinal = hijriCivilDay({ ...before, day: 1 }, adjustment);
      }
    }

    calendarMode = mode;
    hijriAdjustment = adjustment;
    today = CALENDARS[primary].dateOnCivilDay(todayOrdinal, hijriAdjustment);
    cachedView = null;
    return true;
  }

  function visibleDate() {
    const { primary } = CALENDAR_MODES[calendarMode];
    return browsedOrdinal === null ? today : browsedDate(primary, hijriAdjustment);
  }

  function navigate(offsetMonths) {
    const visibleMonth = visibleDate();
    if (!visibleMonth || offsetMonths === 0) return false;

    const { primary } = CALENDAR_MODES[calendarMode];
    const calendar = CALENDARS[primary];
    const nextMonth = calendar.shiftMonth(visibleMonth, offsetMonths);
    if (!nextMonth) return false;

    browsedOrdinal = calendar.toCivilDay({ ...nextMonth, day: 1 }, hijriAdjustment);
    return true;
  }

  function returnToToday() {
    browsedOrdinal = null;
    selection = null;
  }

  function selectDay(ordinal) {
    const visibleMonth = visibleDate();
    const { primary } = CALENDAR_MODES[calendarMode];
    const day = CALENDARS[primary].dateOnCivilDay(ordinal, hijriAdjustment);
    if (!visibleMonth || !day || day.year !== visibleMonth.year || day.month !== visibleMonth.month) return false;

    const gregorianDate = civilOrdinalToGregorian(ordinal);
    if (!gregorianDate) return false;
    browsedOrdinal = ordinal;
    selection = { ordinal, gregorianDate };
    return true;
  }

  function getView(firstWeekday) {
    const visibleMonth = visibleDate();
    if (!visibleMonth) return null;

    const { year, month } = visibleMonth;
    const todayDay = today?.year === year && today.month === month ? today.day : null;
    if (cachedView?.year === year && cachedView.month === month
        && cachedView.weekdays[0] === firstWeekday && cachedView.todayDay === todayDay) {
      return cachedView;
    }

    const { primary, secondary } = CALENDAR_MODES[calendarMode];
    const calendar = CALENDARS[primary];
    const { weekdays, weeks } = calendar.createGrid(visibleMonth, firstWeekday, hijriAdjustment);
    const firstOrdinal = calendar.toCivilDay({ year, month, day: 1 }, hijriAdjustment);
    const leadingCells = (weekdayFromOrdinal(firstOrdinal) - firstWeekday + 7) % 7;
    const weekNumbers = weeks.map((_, index) => numberedWeek(firstOrdinal - leadingCells + index * 7, firstWeekday));
    const secondaryCalendar = CALENDARS[secondary];
    let secondaryWeeks = null;
    if (secondaryCalendar || supportsInternationalCalendar(secondary)) {
      secondaryWeeks = weeks.map((week) => week.map((day) => {
        if (day === null) return null;
        const ordinal = firstOrdinal + day - 1;
        return secondaryCalendar ? secondaryCalendar.dateOnCivilDay(ordinal, hijriAdjustment) : { ordinal };
      }));
    }

    cachedView = {
      calendarSystem: primary,
      secondarySystem: secondaryWeeks ? secondary : null,
      year,
      month,
      firstOrdinal,
      weekdays,
      weeks,
      weekNumbers,
      secondaryWeeks,
      todayDay,
      canPreviousMonth: calendar.shiftMonth(visibleMonth, -1) !== null,
      canNextMonth: calendar.shiftMonth(visibleMonth, 1) !== null,
      canPreviousYear: calendar.shiftMonth(visibleMonth, -12) !== null,
      canNextYear: calendar.shiftMonth(visibleMonth, 12) !== null,
    };
    return cachedView;
  }

  return {
    setToday, setCalendar, navigate, returnToToday, getView, selectDay,
    get selectedOrdinal() { return selection?.ordinal ?? null; },
    get selectedDate() { return selection?.gregorianDate ?? null; },
  };
}
