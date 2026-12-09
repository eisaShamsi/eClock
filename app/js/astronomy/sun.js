import { gregorianToOrdinal } from "../calendar/gregorian.js";
import { DAY_MS, DEGREES, UNIX_EPOCH_JULIAN_DAY, apparentSun, hasCoordinates, localSiderealAngle,
  toJulianDay } from "./ephemeris.js";

const SAMPLE_INTERVAL_MS = 5 * 60_000;
const HORIZON_SINE = Math.sin(-(50 / 60) * DEGREES);
const formats = new Map();

function dateFormatter(timeZone) {
  if (typeof timeZone !== "string" || !timeZone) return null;
  if (formats.has(timeZone)) return formats.get(timeZone);
  try {
    const format = new Intl.DateTimeFormat("en", { calendar: "gregory", numberingSystem: "latn", timeZone,
      year: "numeric", month: "numeric", day: "numeric" });
    formats.set(timeZone, format);
    return format;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
}

function crossing(start, end, rising, altitude) {
  while (end - start > 1000) {
    const middle = (start + end) / 2;
    if ((altitude(middle) >= 0) === rising) end = middle;
    else start = middle;
  }
  return Math.round((start + end) / 2);
}

// Both values are UTC epoch milliseconds for the requested local Gregorian day when available.
// Uses the standard refracted upper-limb horizon (50 arcmin below the geometric horizon).
// https://aa.usno.navy.mil/faq/RST_defs
export function calculateSolarEvents(date, position) {
  const events = { sunrise: null, sunset: null };
  const ordinal = date && gregorianToOrdinal(date);
  if (!Number.isFinite(ordinal) || !hasCoordinates(position)) return events;
  const format = dateFormatter(position.timeZone);
  if (!format) return events;

  const origin = (ordinal - UNIX_EPOCH_JULIAN_DAY - 0.5) * DAY_MS;
  const { latitude, longitude } = position;
  const phi = latitude * DEGREES;
  const sinLat = Math.sin(phi);
  const cosLat = Math.cos(phi);
  function altitude(instant) {
    const jd = toJulianDay(instant);
    const { ra, dec } = apparentSun(jd);
    return sinLat * Math.sin(dec) + cosLat * Math.cos(dec) * Math.cos(localSiderealAngle(jd, longitude) - ra)
      - HORIZON_SINE;
  }
  function onCivilDay(instant) {
    const parts = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
    return parts.year === date.year && parts.month === date.month && parts.day === date.day;
  }

  // Bracket any IANA offset, including across the international date line or a DST transition.
  let previousInstant = origin - DAY_MS;
  let wasUp = altitude(previousInstant) >= 0;
  for (let instant = previousInstant + SAMPLE_INTERVAL_MS; instant <= origin + 2 * DAY_MS;
    instant += SAMPLE_INTERVAL_MS) {
    const isUp = altitude(instant) >= 0;
    if (wasUp !== isUp) {
      const event = crossing(previousInstant, instant, isUp, altitude);
      if (onCivilDay(event)) {
        events[isUp ? "sunrise" : "sunset"] ??= event;
        if (events.sunrise !== null && events.sunset !== null) break;
      }
    }
    previousInstant = instant;
    wasUp = isUp;
  }
  return events;
}
