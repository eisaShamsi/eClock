import {
  createGregorianGrid,
  gregorianCivilOrdinal,
  gregorianToOrdinal,
  MAX_GREGORIAN_ORDINAL,
  MIN_GREGORIAN_ORDINAL,
  ordinalToGregorian,
  shiftGregorianMonth,
} from "./gregorian.js";
import {
  createHijriGrid,
  hijriToOrdinal,
  MAX_HIJRI_ORDINAL,
  MIN_HIJRI_ORDINAL,
  ordinalToHijri,
  shiftHijriMonth,
} from "./hijri.js";

const CALENDARS = {
  gregory: {
    toOrdinal: gregorianToOrdinal,
    fromOrdinal: ordinalToGregorian,
    firstOrdinal: MIN_GREGORIAN_ORDINAL,
    lastOrdinal: MAX_GREGORIAN_ORDINAL,
    createGrid: createGregorianGrid,
    shiftMonth: shiftGregorianMonth,
  },
  hijri: {
    toOrdinal: hijriToOrdinal,
    fromOrdinal: ordinalToHijri,
    firstOrdinal: MIN_HIJRI_ORDINAL,
    lastOrdinal: MAX_HIJRI_ORDINAL,
    createGrid: createHijriGrid,
    shiftMonth: shiftHijriMonth,
  },
};

export function createCalendarState() {
  let calendarSystem = "gregory";
  let gregorianToday = null;
  let todayOrdinal = null;
  let today = null;
  let browsedOrdinal = null;
  let cachedView = null;

  function setToday({ year, month, day }) {
    if (gregorianToday?.year === year && gregorianToday.month === month && gregorianToday.day === day) {
      return;
    }

    gregorianToday = { year, month, day };
    todayOrdinal = gregorianCivilOrdinal(gregorianToday);
    today = CALENDARS[calendarSystem].fromOrdinal(todayOrdinal);
  }

  function setCalendar(system) {
    if (!Object.hasOwn(CALENDARS, system) || calendarSystem === system) return false;

    calendarSystem = system;
    today = CALENDARS[calendarSystem].fromOrdinal(todayOrdinal);
    return true;
  }

  function visibleDate() {
    if (browsedOrdinal === null) return today;

    const calendar = CALENDARS[calendarSystem];
    // Clip the destination view while preserving the original browsed anchor.
    const ordinal = Math.min(calendar.lastOrdinal, Math.max(calendar.firstOrdinal, browsedOrdinal));
    return calendar.fromOrdinal(ordinal);
  }

  function navigate(offsetMonths) {
    const visibleMonth = visibleDate();
    if (!visibleMonth || offsetMonths === 0) return false;

    const calendar = CALENDARS[calendarSystem];
    const nextMonth = calendar.shiftMonth(visibleMonth, offsetMonths);
    if (!nextMonth) return false;

    browsedOrdinal = calendar.toOrdinal({ ...nextMonth, day: 1 });
    return true;
  }

  function returnToToday() {
    browsedOrdinal = null;
  }

  function getView(firstWeekday) {
    const visibleMonth = visibleDate();
    if (!visibleMonth) return null;

    const { year, month } = visibleMonth;
    const todayDay = today?.year === year && today.month === month ? today.day : null;
    if (cachedView?.calendarSystem === calendarSystem
        && cachedView.year === year && cachedView.month === month
        && cachedView.weekdays[0] === firstWeekday && cachedView.todayDay === todayDay) {
      return cachedView;
    }

    const calendar = CALENDARS[calendarSystem];
    cachedView = {
      calendarSystem,
      year,
      month,
      ...calendar.createGrid(visibleMonth, firstWeekday),
      todayDay,
      canPreviousMonth: calendar.shiftMonth(visibleMonth, -1) !== null,
      canNextMonth: calendar.shiftMonth(visibleMonth, 1) !== null,
      canPreviousYear: calendar.shiftMonth(visibleMonth, -12) !== null,
      canNextYear: calendar.shiftMonth(visibleMonth, 12) !== null,
    };
    return cachedView;
  }

  return { setToday, setCalendar, navigate, returnToToday, getView };
}
