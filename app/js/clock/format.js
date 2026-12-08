import { arabic } from "../../locales/ar.js";
import { convertDigits } from "../i18n/numerals.js";
import { timeZoneForChoice } from "./time-zones.js";

const MAX_FORMATTER_CONFIGURATIONS = 8;
const TIME_FIELDS = new Set(["hour", "minute", "second"]);

function readDeviceZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function createDateFormatters(locale, options) {
  const fields = { ...options, year: "numeric", month: "long", day: "numeric" };
  const date = new Intl.DateTimeFormat(locale, { ...fields, weekday: "long" });
  const dateOnly = new Intl.DateTimeFormat(locale, fields);
  return { date, dateOnly, dateNumberingSystem: date.resolvedOptions().numberingSystem };
}

function formatDate(instantMs, { date, dateOnly, dateNumberingSystem }, numberingSystem) {
  const dateParts = date.formatToParts(instantMs);
  const weekdayText = dateParts.find(({ type }) => type === "weekday")?.value;
  let dateText = dateParts.map(({ value }) => value).join("");
  let dateOnlyText = dateOnly.format(instantMs);
  if (dateNumberingSystem !== numberingSystem) {
    dateText = convertDigits(dateText, numberingSystem);
    dateOnlyText = convertDigits(dateOnlyText, numberingSystem);
  }
  return { dateText, dateOnlyText, weekdayText };
}

export function createCivilDateFormatter() {
  let previous;
  let formatters;
  return function formatCivilDate({ year, month, day }, { locale, numberingSystem }) {
    if (!previous || previous.locale !== locale || previous.numberingSystem !== numberingSystem) {
      formatters = createDateFormatters(locale, { calendar: "gregory", timeZone: "UTC", numberingSystem });
    } else if (previous.year === year && previous.month === month && previous.day === day) {
      return previous.display;
    }

    const utc = new Date(0);
    utc.setUTCFullYear(year, month - 1, day);
    const display = formatDate(utc.getTime(), formatters, numberingSystem);
    previous = { locale, numberingSystem, year, month, day, display };
    return display;
  };
}

function createFormatters(timeZone, { locale, numberingSystem, hourCycle, showSeconds }) {
  const zoneOptions = { calendar: "gregory", timeZone };
  let fields;

  try {
    fields = new Intl.DateTimeFormat("en-GB", {
      ...zoneOptions,
      numberingSystem: "latn",
      era: "short",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hourCycle: "h23",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }

  const displayOptions = { ...zoneOptions, numberingSystem };
  const clockOptions = {
    ...displayOptions,
    hour: "numeric",
    minute: "2-digit",
    second: showSeconds ? "2-digit" : undefined,
  };
  let time = hourCycle === "h12"
    ? new Intl.DateTimeFormat(locale, { ...clockOptions, hourCycle })
    : null;
  if (time && time.resolvedOptions().hourCycle !== "h12") {
    // Older Intl data can provide a localized period even when it chooses h11.
    time = new Intl.DateTimeFormat(locale, { ...clockOptions, hour12: true });
  }
  return {
    fields,
    time,
    ...createDateFormatters(locale, displayOptions),
    timeOptions: time?.resolvedOptions(),
  };
}

function formatNumericTime({ hour, minute, second }, preferences, localizedParts) {
  const { hourCycle, showSeconds, numberingSystem, locale, dayPeriods } = preferences;
  const isTwelveHour = hourCycle === "h12";
  const displayHour = isTwelveHour ? hour % 12 || 12 : hour;
  const formatNumber = (number, width = 2) =>
    convertDigits(String(number).padStart(width, "0"), numberingSystem);
  const parts = [{ type: "hour", value: formatNumber(displayHour, isTwelveHour ? 1 : 2) }];
  if (isTwelveHour) parts.push({ type: "literal", value: ":" });
  parts.push({ type: "minute", value: formatNumber(minute) });

  if (showSeconds) {
    parts.push(
      { type: "literal", value: isTwelveHour ? ":" : "\u202f" },
      { type: "second", value: formatNumber(second) },
    );
  }

  if (isTwelveHour) {
    const periods = dayPeriods ?? (locale.split("-")[0] === "ar" ? arabic.dayPeriods
      : { am: "AM", pm: "PM" });
    const periodIndex = localizedParts.findIndex(({ type }) => type === "dayPeriod");
    const period = localizedParts[periodIndex]
      ?? { type: "dayPeriod", value: hour < 12 ? periods.am : periods.pm };
    const hourIndex = localizedParts.findIndex(({ type }) => type === "hour");
    if (periodIndex >= 0 && periodIndex < hourIndex) {
      const separator = localizedParts[periodIndex + 1];
      if (separator?.type === "literal") parts.unshift(separator);
      parts.unshift(period);
    } else {
      const separator = localizedParts[periodIndex - 1];
      parts.push(separator?.type === "literal" ? separator : { type: "literal", value: " " }, period);
    }
  }

  return parts;
}

function useTimeColons(parts) {
  return parts.map((part, index) => {
    if (part.type === "literal"
        && TIME_FIELDS.has(parts[index - 1]?.type)
        && TIME_FIELDS.has(parts[index + 1]?.type)) {
      return { type: "literal", value: ":" };
    }
    return part;
  });
}

// Use the native local fields when the device's IANA identifier is unavailable.
function deviceFieldsAsUtc(instantMs) {
  const local = new Date(instantMs);
  const utc = new Date(0);
  utc.setUTCFullYear(local.getFullYear(), local.getMonth(), local.getDate());
  utc.setUTCHours(local.getHours(), local.getMinutes(), local.getSeconds(), local.getMilliseconds());
  return utc.getTime();
}

export function createClockProjector({ resolveDeviceZone = readDeviceZone } = {}) {
  const formatterCache = new Map();

  function getFormatters(timeZone, preferences) {
    const { locale, numberingSystem, hourCycle, showSeconds } = preferences;
    const key = JSON.stringify([timeZone, locale, numberingSystem, hourCycle, showSeconds]);
    if (!formatterCache.has(key)) {
      if (formatterCache.size === MAX_FORMATTER_CONFIGURATIONS) {
        formatterCache.delete(formatterCache.keys().next().value);
      }
      formatterCache.set(key, createFormatters(timeZone, preferences));
    }
    return formatterCache.get(key);
  }

  return function projectClock(instantMs, preferences) {
    const { timeZoneChoice, hourCycle, numberingSystem } = preferences;
    const useDeviceZone = timeZoneChoice === "device";
    let effectiveTimeZone = useDeviceZone ? resolveDeviceZone() : timeZoneForChoice(timeZoneChoice);
    let formatters = effectiveTimeZone ? getFormatters(effectiveTimeZone, preferences) : null;
    const timeZoneFallback = !useDeviceZone && !formatters;

    if (timeZoneFallback) {
      effectiveTimeZone = resolveDeviceZone();
      formatters = effectiveTimeZone ? getFormatters(effectiveTimeZone, preferences) : null;
    }

    let displayInstant = instantMs;
    if (!formatters) {
      effectiveTimeZone = "device";
      displayInstant = deviceFieldsAsUtc(instantMs);
      formatters = getFormatters("UTC", preferences);
    }

    const { fields, time, timeOptions } = formatters;
    const numeric = Object.fromEntries(fields.formatToParts(displayInstant).map(({ type, value }) => [type, value]));
    const year = Number(numeric.year);
    const gregorianDate = {
      year: numeric.era === "BC" ? 1 - year : year,
      month: Number(numeric.month),
      day: Number(numeric.day),
    };
    const localHour = Number(numeric.hour) % 24;
    const localMinute = Number(numeric.minute);
    const localSecond = Number(numeric.second);

    const localizedParts = time?.formatToParts(displayInstant) ?? [];
    let timeParts;
    if (timeOptions?.hourCycle !== hourCycle) {
      timeParts = formatNumericTime({
        hour: localHour,
        minute: localMinute,
        second: localSecond,
      }, preferences, localizedParts);
    } else {
      timeParts = useTimeColons(localizedParts);
      if (timeOptions.numberingSystem !== numberingSystem) {
        timeParts = timeParts.map(({ type, value }) => ({ type, value: convertDigits(value, numberingSystem) }));
      }
    }

    return {
      instantMs, effectiveTimeZone, gregorianDate, timeParts,
      ...formatDate(displayInstant, formatters, numberingSystem), localHour, localMinute, localSecond, timeZoneFallback,
    };
  };
}
