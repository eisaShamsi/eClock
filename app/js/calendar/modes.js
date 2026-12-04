import { ordinalToHijri } from "./hijri.js";
import { INTERNATIONAL_CALENDARS, isInternationalCalendar, supportsInternationalCalendar } from "./international.js";

const internationalModes = ["gregory", "hijri"].flatMap(primary => INTERNATIONAL_CALENDARS.map(secondary => (
  [`${primary}-${secondary}`, Object.freeze({ primary, secondary })]
)));

export const CALENDAR_MODES = Object.freeze({
  gregory: Object.freeze({ primary: "gregory", secondary: null }),
  hijri: Object.freeze({ primary: "hijri", secondary: null }),
  "gregory-hijri": Object.freeze({ primary: "gregory", secondary: "hijri" }),
  "hijri-gregory": Object.freeze({ primary: "hijri", secondary: "gregory" }),
  ...Object.fromEntries(internationalModes),
});

export function getSelectableCalendarModes() {
  return Object.keys(CALENDAR_MODES).filter((mode) => {
    const { secondary } = CALENDAR_MODES[mode];
    return !isInternationalCalendar(secondary) || supportsInternationalCalendar(secondary);
  });
}

export function isHijriAdjustment(value) {
  return value === -1 || value === 0 || value === 1;
}

export function hijriDateOnCivilDay(ordinal, adjustment = 0) {
  if (!Number.isSafeInteger(ordinal) || !isHijriAdjustment(adjustment)) return null;
  return ordinalToHijri(ordinal + adjustment);
}
