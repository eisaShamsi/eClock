import { gregorianCivilOrdinal } from "../calendar/gregorian.js";
import { hijriDateOnCivilDay } from "../calendar/modes.js";
import { createClockProjector } from "../clock/format.js";
import { calculatePrayerHours, PRAYER_EVENTS } from "./hijri-calculator.js";

const UNIX_EPOCH = gregorianCivilOrdinal({ year: 1970, month: 1, day: 1 });
const MILLISECONDS_PER_DAY = 86_400_000;
const MILLISECONDS_PER_MINUTE = 60_000;

// Select regional profiles from Hijri Calendar. Other zones use its MWL default.
const REGIONAL_METHODS = new Map([
  ["Asia/Dubai", "uae"], ["Asia/Riyadh", "ummAlQura"], ["Africa/Cairo", "egyptian"],
  ["Asia/Amman", "jordan"], ["Asia/Karachi", "karachi"], ["Asia/Dhaka", "karachi"],
  ["Asia/Kuwait", "kuwait"], ["Asia/Qatar", "qatar"], ["Europe/Istanbul", "turkey"],
  ["Africa/Algiers", "algeria"], ["Africa/Tunis", "tunisia"], ["Africa/Casablanca", "morocco"],
  ["Africa/Tripoli", "libya"], ["Asia/Gaza", "palestine"], ["Asia/Hebron", "palestine"],
  ["Asia/Tehran", "tehran"], ["Asia/Singapore", "singapore"],
  ["Asia/Kuala_Lumpur", "malaysia"], ["Asia/Kuching", "malaysia"],
  ["Asia/Jakarta", "indonesia"], ["Asia/Pontianak", "indonesia"],
  ["Asia/Makassar", "indonesia"], ["Asia/Jayapura", "indonesia"],
]);

function readDeviceTimeZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function createPrayerSchedule({ resolveTimeZone = readDeviceTimeZone } = {}) {
  const projectClock = createClockProjector({ resolveDeviceZone: resolveTimeZone });
  let zone;
  let civilFormatter;
  let cached;

  return function projectSchedule(instantMs, position, { locale, numberingSystem, hourCycle, dayPeriods }) {
    if (!position) {
      cached = null;
      return null;
    }
    const timeZone = position.timeZone ?? resolveTimeZone();
    if (timeZone !== zone || civilFormatter === undefined) {
      zone = timeZone;
      cached = null;
      try {
        civilFormatter = new Intl.DateTimeFormat("en", {
          calendar: "gregory", numberingSystem: "latn", timeZone,
          year: "numeric", month: "numeric", day: "numeric",
        });
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        civilFormatter = null;
      }
    }
    if (!civilFormatter) return null;
    const parts = civilFormatter.formatToParts(instantMs);
    const date = Object.fromEntries(parts.filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, Number(value)]));
    const ordinal = gregorianCivilOrdinal(date);
    if (ordinal === null) return null;

    const formatKey = JSON.stringify([locale, numberingSystem, hourCycle]);
    if (cached?.ordinal === ordinal && cached.position === position && cached.formatKey === formatKey) {
      return cached.times;
    }

    const method = REGIONAL_METHODS.get(timeZone) ?? "mwl";
    const hours = calculatePrayerHours(date, position, {
      method,
      asrFactor: method === "karachi" ? 2 : 1,
      highLatitude: "angleBased",
      isRamadan: method === "ummAlQura" && hijriDateOnCivilDay(ordinal)?.month === 9,
    });
    const clockPreferences = {
      locale, numberingSystem, hourCycle, dayPeriods, showSeconds: false,
      timeZoneChoice: timeZone ?? "device",
    };
    const midnightUtc = (ordinal - UNIX_EPOCH) * MILLISECONDS_PER_DAY;
    const times = Object.fromEntries(PRAYER_EVENTS.map((event) => {
      const hour = hours[event];
      if (!Number.isFinite(hour)) return [event, null];
      const utcEvent = midnightUtc + Math.round(hour * 60) * MILLISECONDS_PER_MINUTE;
      const { timeParts } = projectClock(utcEvent, clockPreferences);
      return [event, timeParts.map(({ value }) => value).join("")];
    }));
    cached = { ordinal, position, formatKey, times: Object.values(times).some(Boolean) ? times : null };
    return cached.times;
  };
}
