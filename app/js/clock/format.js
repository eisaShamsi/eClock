import { arabic } from "../../locales/ar.js";

const DIGITS = {
  latn: "0123456789",
  arab: "٠١٢٣٤٥٦٧٨٩",
};
const MAX_FORMATTER_CONFIGURATIONS = 8;

function readDeviceZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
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
  const time = new Intl.DateTimeFormat(locale, {
    ...displayOptions,
    hourCycle,
    hour: hourCycle === "h23" ? "2-digit" : "numeric",
    minute: "2-digit",
    second: showSeconds ? "2-digit" : undefined,
  });
  const date = new Intl.DateTimeFormat(locale, {
    ...displayOptions,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return {
    fields,
    time,
    date,
    timeOptions: time.resolvedOptions(),
    dateOptions: date.resolvedOptions(),
  };
}

function convertDigits(value, targetSystem) {
  const to = DIGITS[targetSystem];
  const from = targetSystem === "arab" ? DIGITS.latn : DIGITS.arab;
  const sourcePattern = targetSystem === "arab" ? /[0-9]/g : /[٠-٩]/g;
  return value.replace(sourcePattern, (digit) => to[from.indexOf(digit)]);
}

function formatFallbackTime({ hour, minute, second }, preferences) {
  const { hourCycle, showSeconds, numberingSystem, locale } = preferences;
  const isTwelveHour = hourCycle === "h12";
  const displayHour = isTwelveHour ? hour % 12 || 12 : hour;
  const formatNumber = (number, width = 2) =>
    convertDigits(String(number).padStart(width, "0"), numberingSystem);
  const parts = [
    { type: "hour", value: formatNumber(displayHour, isTwelveHour ? 1 : 2) },
    { type: "literal", value: ":" },
    { type: "minute", value: formatNumber(minute) },
  ];

  if (showSeconds) {
    parts.push({ type: "literal", value: ":" }, { type: "second", value: formatNumber(second) });
  }

  if (isTwelveHour) {
    const periods = locale.split("-")[0] === "ar" ? arabic.dayPeriods : { am: "AM", pm: "PM" };
    parts.push(
      { type: "literal", value: " " },
      { type: "dayPeriod", value: hour < 12 ? periods.am : periods.pm },
    );
  }

  return parts;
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
    let effectiveTimeZone = useDeviceZone ? resolveDeviceZone() : timeZoneChoice;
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

    const { fields, time, date, timeOptions, dateOptions } = formatters;
    const numeric = Object.fromEntries(fields.formatToParts(displayInstant).map(({ type, value }) => [type, value]));
    const year = Number(numeric.year);
    const gregorianDate = {
      year: numeric.era === "BC" ? 1 - year : year,
      month: Number(numeric.month),
      day: Number(numeric.day),
    };
    const localSecond = Number(numeric.second);

    let timeParts = time.formatToParts(displayInstant);
    if (timeOptions.hourCycle !== hourCycle) {
      timeParts = formatFallbackTime({
        hour: Number(numeric.hour) % 24,
        minute: Number(numeric.minute),
        second: localSecond,
      }, preferences);
    } else if (timeOptions.numberingSystem !== numberingSystem) {
      timeParts = timeParts.map(({ type, value }) => ({ type, value: convertDigits(value, numberingSystem) }));
    }

    let dateText = date.format(displayInstant);
    if (dateOptions.numberingSystem !== numberingSystem) {
      dateText = convertDigits(dateText, numberingSystem);
    }

    return { instantMs, effectiveTimeZone, gregorianDate, timeParts, dateText, localSecond, timeZoneFallback };
  };
}
