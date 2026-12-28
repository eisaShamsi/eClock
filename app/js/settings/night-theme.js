import { hasCoordinates } from "../astronomy/ephemeris.js";
import { calculateSolarEvents } from "../astronomy/sun.js";

const MAX_DATE_MS = 8_640_000_000_000_000;

export function isNightThemeTime(value) {
  return typeof value === "string" && value.length === 5
    && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/u.test(value);
}

function timeToMinutes(time) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function inNightWindow(now, start, end) {
  return start > end ? now >= start || now < end : now >= start && now < end;
}

function readDeviceZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function createNightThemeSchedule({ resolveTimeZone = readDeviceZone } = {}) {
  let formattedZone;
  let formatter;
  let dailySolar;

  function localFields(instantMs, timeZone) {
    if (!timeZone) return null;
    if (formattedZone !== timeZone) {
      formattedZone = timeZone;
      try {
        formatter = new Intl.DateTimeFormat("en-GB", {
          calendar: "gregory", numberingSystem: "latn", timeZone,
          year: "numeric", month: "numeric", day: "numeric", hourCycle: "h23", hour: "numeric", minute: "numeric",
        });
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        formatter = null;
      }
    }
    return formatter && Object.fromEntries(formatter.formatToParts(instantMs).map(
      ({ type, value }) => [type, Number(value)],
    ));
  }

  function wallMinutes(instantMs, effectiveClockZone) {
    if (effectiveClockZone === "device") {
      const date = new Date(instantMs);
      return date.getHours() * 60 + date.getMinutes();
    }
    const fields = localFields(instantMs, effectiveClockZone);
    return fields ? (fields.hour % 24) * 60 + fields.minute : null;
  }

  function solarNight(instantMs, position) {
    if (!hasCoordinates(position)) return false;
    const timeZone = position.timeZone ?? resolveTimeZone();
    const fields = localFields(instantMs, timeZone);
    if (!fields) return false;

    const { year, month, day } = fields;
    const { latitude, longitude } = position;
    const key = `${timeZone}/${year}/${month}/${day}/${latitude}/${longitude}`;
    if (dailySolar?.key !== key) {
      const events = calculateSolarEvents({ year, month, day }, { latitude, longitude, timeZone });
      dailySolar = { key, ...events };
    }
    const { sunrise, sunset } = dailySolar;
    return sunrise !== null && sunset !== null && inNightWindow(instantMs, sunset, sunrise);
  }

  return function isNightThemeActive(instantMs, effectiveClockZone, position, preferences) {
    if (!preferences?.nightThemeEnabled || !Number.isFinite(instantMs) || Math.abs(instantMs) > MAX_DATE_MS) return false;
    const { nightThemeMode, nightThemeStart, nightThemeEnd } = preferences;
    if (nightThemeMode === "solar") return solarNight(instantMs, position);
    if (nightThemeMode !== "fixed" || !isNightThemeTime(nightThemeStart) || !isNightThemeTime(nightThemeEnd)) return false;
    const now = wallMinutes(instantMs, effectiveClockZone);
    return now !== null && inNightWindow(now, timeToMinutes(nightThemeStart), timeToMinutes(nightThemeEnd));
  };
}
