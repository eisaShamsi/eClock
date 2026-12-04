import { ordinalToHijri } from "./hijri.js";

export const CALENDAR_MODES = Object.freeze({
  gregory: Object.freeze({ primary: "gregory", secondary: null }),
  hijri: Object.freeze({ primary: "hijri", secondary: null }),
  "gregory-hijri": Object.freeze({ primary: "gregory", secondary: "hijri" }),
  "hijri-gregory": Object.freeze({ primary: "hijri", secondary: "gregory" }),
});

export function isHijriAdjustment(value) {
  return value === -1 || value === 0 || value === 1;
}

export function hijriDateOnCivilDay(ordinal, adjustment = 0) {
  if (!Number.isSafeInteger(ordinal) || !isHijriAdjustment(adjustment)) return null;
  return ordinalToHijri(ordinal + adjustment);
}
