import { arabic } from "./ar.js";
import { convertDigits } from "../js/i18n/numerals.js";

const TIME_UNITS = ["hour", "minute", "second"];
const HIJRI_MONTH_SAMPLES = Array.from({ length: 12 }, (_, month) => Date.UTC(2025, 6, 10 + Math.round(month * 29.5)));
const GREGORIAN_MONTH_SAMPLES = Array.from({ length: 12 }, (_, month) => Date.UTC(2026, month, 15));
const NATIVE_NUMERALS = { "fa-IR": "arabext", "bn-BD": "beng", "my-MM": "mymr" };

function localizedEntries(keys, values) {
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]));
}

function calendarData(locale, calendar, samples) {
  function format(options) {
    return new Intl.DateTimeFormat(locale, { calendar, timeZone: "UTC", numberingSystem: "latn", ...options });
  }

  const monthOptions = { year: "numeric", month: "long", era: "short" };
  const month = format(monthOptions);
  const date = format({ ...monthOptions, day: "numeric" });
  const weekdayDate = format({ ...monthOptions, day: "numeric", weekday: "long" });
  const sample = samples[0];
  const supported = month.resolvedOptions().calendar === calendar;
  if (!supported) return null;

  function monthNames(formatter) {
    return samples.map((instant) => formatter.formatToParts(instant).find(({ type }) => type === "month").value);
  }

  function pattern(parts) {
    return parts.map(({ type, value }) => type === "literal" ? value : `{${type}}`).join("");
  }

  return {
    months: monthNames(month),
    monthsInDate: monthNames(date),
    era: month.formatToParts(sample).find(({ type }) => type === "era")?.value ?? "",
    formats: {
      month: pattern(month.formatToParts(sample)),
      date: pattern(date.formatToParts(sample)),
      fullDate: pattern(weekdayDate.formatToParts(sample)),
      range: "{start} – {end}",
      datePair: "{primary} · {secondary}",
    },
  };
}

function localeWeekdays(locale, width) {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: width, timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, weekday) => formatter.format(Date.UTC(2024, 0, 7 + weekday)));
}

function localeClockLabels(locale, defaultNumberingSystem) {
  const hours = new Intl.NumberFormat(locale, {
    style: "unit", unit: "hour", unitDisplay: "short", numberingSystem: "latn",
  });
  return Object.fromEntries([...new Set(["arab", "latn", defaultNumberingSystem])].map((numberingSystem) => [
    numberingSystem,
    { h23: convertDigits(hours.format(24), numberingSystem), h12: convertDigits(hours.format(12), numberingSystem) },
  ]));
}

export function createLocale({ locale, name, direction = "ltr", ui, deviceZone, zoneFallback,
  unavailableTimeZone, saveUnavailable, calendarOutOfRange, timeUnits, hijriAdjustmentLabels,
  timeZoneRegions, zones }) {
  let messages;
  const metadata = { locale, name, direction };

  function load() {
    if (messages) return messages;
    const defaultNumberingSystem = NATIVE_NUMERALS[locale]
      ?? new Intl.NumberFormat(locale).resolvedOptions().numberingSystem;
    const gregorian = calendarData(locale, "gregory", GREGORIAN_MONTH_SAMPLES);
    const hijri = calendarData(locale, "islamic-civil", HIJRI_MONTH_SAMPLES);
    const periods = new Intl.DateTimeFormat(locale, { hour: "numeric", hour12: true, timeZone: "UTC" });
    const periodAt = (hour) => periods.formatToParts(Date.UTC(2026, 0, 1, hour))
      .find(({ type }) => type === "dayPeriod")?.value;

    messages = {
      ...metadata, ui, deviceZone, zoneFallback, unavailableTimeZone, saveUnavailable, calendarOutOfRange,
      defaultNumberingSystem,
      dayPeriods: { am: periodAt(9) ?? "AM", pm: periodAt(15) ?? "PM" },
      timeUnits: localizedEntries(TIME_UNITS, timeUnits),
      hourFormats: localeClockLabels(locale, defaultNumberingSystem),
      months: gregorian.months,
      monthsInDate: gregorian.monthsInDate,
      hijriMonths: hijri?.months ?? arabic.hijriMonths,
      hijriMonthsInDate: hijri?.monthsInDate ?? arabic.hijriMonths,
      calendarEra: { gregory: gregorian.era, hijri: hijri?.era ?? arabic.calendarEra.hijri },
      calendarNames: { gregory: ui.calendarGregorian, hijri: ui.calendarHijri },
      gregorianCalendarFormats: gregorian.formats,
      calendarFormats: hijri?.formats ?? arabic.calendarFormats,
      hijriAdjustmentLabels: localizedEntries(["-1", "1"], hijriAdjustmentLabels),
      weekdays: localeWeekdays(locale, "long"),
      weekdayShort: localeWeekdays(locale, "short"),
      timeZoneRegions: localizedEntries(Object.keys(arabic.timeZoneRegions), timeZoneRegions),
      zones: localizedEntries(Object.keys(arabic.zones), zones),
    };
    return messages;
  }

  return { ...metadata, load };
}
