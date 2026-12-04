import { convertDigits } from "../i18n/numerals.js";
import { gregorianCivilOrdinal } from "./gregorian.js";

export const INTERNATIONAL_CALENDARS = Object.freeze([
  "hebrew", "persian", "chinese", "japanese", "indian", "buddhist",
  "coptic", "ethiopic", "dangi", "roc", "islamic-umalqura",
]);

const OPTIONS = {
  day: { day: "numeric" },
  date: { day: "numeric", month: "long", year: "numeric", era: "short" },
  weekdayDate: { weekday: "long", day: "numeric", month: "long", year: "numeric", era: "short" },
};
const MAX_FORMATTERS = 24;
const formatters = new Map();
const supported = new Map();
const UNIX_EPOCH_ORDINAL = gregorianCivilOrdinal({ year: 1970, month: 1, day: 1 });
const MILLISECONDS_PER_DAY = 86_400_000;

export function isInternationalCalendar(calendar) {
  return INTERNATIONAL_CALENDARS.includes(calendar);
}

function createFormatter(calendar, locale, numberingSystem, style) {
  try {
    const formatter = new Intl.DateTimeFormat(locale, {
      calendar, numberingSystem, timeZone: "UTC", ...OPTIONS[style],
    });
    return formatter.resolvedOptions().calendar === calendar ? formatter : null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function supportsInternationalCalendar(calendar) {
  if (!isInternationalCalendar(calendar)) return false;
  if (!supported.has(calendar)) {
    const formatter = createFormatter(calendar, "en", "latn", "date");
    supported.set(calendar, Boolean(formatter?.formatToParts(0).some(({ type }) => type === "day")));
  }
  return supported.get(calendar);
}

function getFormatter(calendar, locale, numberingSystem, style) {
  const key = JSON.stringify([calendar, locale, numberingSystem, style]);
  if (!formatters.has(key)) {
    if (formatters.size >= MAX_FORMATTERS) formatters.delete(formatters.keys().next().value);
    formatters.set(key, createFormatter(calendar, locale, numberingSystem, style));
  }
  return formatters.get(key);
}

function utcMillis(ordinal) {
  if (!Number.isSafeInteger(ordinal)) return null;
  // The input is already a civil day in the selected time zone. UTC keeps that day intact.
  const instant = (ordinal - UNIX_EPOCH_ORDINAL) * MILLISECONDS_PER_DAY;
  return Math.abs(instant) <= 8.64e15 ? instant : null;
}

export function formatInternationalDate(ordinal, calendar, locale, numberingSystem, { weekday = false } = {}) {
  const instant = utcMillis(ordinal);
  if (instant === null || !supportsInternationalCalendar(calendar)) return null;
  const formatter = getFormatter(calendar, locale, numberingSystem, weekday ? "weekdayDate" : "date");
  return formatter ? convertDigits(formatter.format(instant), numberingSystem) : null;
}

export function formatInternationalDay(ordinal, calendar, locale, numberingSystem) {
  const instant = utcMillis(ordinal);
  if (instant === null || !supportsInternationalCalendar(calendar)) return null;
  const formatter = getFormatter(calendar, locale, numberingSystem, "day");
  const day = formatter?.formatToParts(instant).find(({ type }) => type === "day")?.value;
  return day === undefined ? null : convertDigits(day, numberingSystem);
}
