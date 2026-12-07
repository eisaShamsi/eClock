import { gregorianCivilOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { hijriDateOnCivilDay } from "../calendar/modes.js";
import { createClockProjector } from "../clock/format.js";
import { ADHAN_PRAYERS } from "./adhan-timing.js";
import { calculatePrayerHours, PRAYER_EVENTS } from "./hijri-calculator.js";

const UNIX_EPOCH = gregorianCivilOrdinal({ year: 1970, month: 1, day: 1 });
const MILLISECONDS_PER_DAY = 86_400_000;
const MILLISECONDS_PER_MINUTE = 60_000;
const EMPTY_SCHEDULE = Object.freeze({ times: null, active: null, adhanEvents: Object.freeze([]) });

// Country defaults from the v5.1 source for the local calculation profiles in eClock.
const COUNTRY_METHODS = new Map([
  ["AE", "uae"], ["SA", "ummAlQura"], ["KW", "kuwait"], ["QA", "qatar"], ["BH", "bahrain"], ["OM", "oman"],
  ["EG", "egyptian"], ["JO IL", "jordan"], ["PS", "palestine"], ["LY", "libya"], ["TN", "tunisia"],
  ["DZ", "algeria"], ["MA EH GI", "morocco"], ["TR AL XK BG CY GE GR RO", "turkey"], ["IR AM", "tehran"],
  ["PK", "banuri", 2], ["AF IN BD BB BT FJ GY MM MU NP TT", "karachi", 2], ["HK MO", "karachi"],
  ["TM BW CN LS RE SZ ZM", "mwl", 2], ["MY", "malaysia"], ["SG", "singapore"], ["ID TL", "indonesia"],
  ["FR MC PM", "france"], ["US CA AS BM GU MP PR UA UM VI", "isna"],
].flatMap(([countries, method, asrFactor = 1]) => countries.split(" ").map(country => [country, { method, asrFactor }])));

// GPS supplies coordinates without a country code. Use known device zones in that case.
const REGIONAL_METHODS = new Map([
  ["Asia/Dubai", "uae"], ["Asia/Riyadh", "ummAlQura"], ["Africa/Cairo", "egyptian"],
  ["Asia/Amman", "jordan"], ["Asia/Karachi", "banuri"], ["Asia/Dhaka", "karachi"],
  ["Asia/Kuwait", "kuwait"], ["Asia/Qatar", "qatar"], ["Europe/Istanbul", "turkey"],
  ["Asia/Bahrain", "bahrain"], ["Asia/Muscat", "oman"],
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

function prayerInstants(date, ordinal, position, { method, timeZone, asrFactor }) {
  const hours = calculatePrayerHours(date, position, {
    method,
    timeZone,
    asrFactor,
    highLatitude: "angleBased",
    isRamadan: method === "ummAlQura" && hijriDateOnCivilDay(ordinal)?.month === 9,
  });
  const midnightUtc = (ordinal - UNIX_EPOCH) * MILLISECONDS_PER_DAY;
  return Object.fromEntries(PRAYER_EVENTS.map((event) => {
    const hour = hours[event];
    const eventInstant = Number.isFinite(hour)
      ? midnightUtc + Math.round(hour * 60) * MILLISECONDS_PER_MINUTE : null;
    return [event, eventInstant];
  }));
}

function localCivilDate(formatter, instantMs) {
  const parts = formatter.formatToParts(instantMs);
  return Object.fromEntries(parts.filter(({ type }) => type !== "literal")
    .map(({ type, value }) => [type, Number(value)]));
}

export function createPrayerSchedule({ resolveTimeZone = readDeviceTimeZone } = {}) {
  const projectClock = createClockProjector({ resolveDeviceZone: resolveTimeZone });
  let zone;
  let civilFormatter;
  let cached;
  let cachedPreview;

  return function projectSchedule(instantMs, position, { locale, numberingSystem, hourCycle, dayPeriods }, previewDate = null) {
    if (!position) {
      cached = null;
      cachedPreview = null;
      return EMPTY_SCHEDULE;
    }
    const timeZone = position.timeZone ?? resolveTimeZone();
    if (timeZone !== zone || civilFormatter === undefined) {
      zone = timeZone;
      cached = null;
      cachedPreview = null;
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
    if (!civilFormatter) return EMPTY_SCHEDULE;
    const date = previewDate ?? localCivilDate(civilFormatter, instantMs);
    const ordinal = gregorianCivilOrdinal(date);
    if (ordinal === null) return EMPTY_SCHEDULE;

    const minuteStart = Math.floor(instantMs / MILLISECONDS_PER_MINUTE) * MILLISECONDS_PER_MINUTE;
    const formatKey = JSON.stringify([locale, numberingSystem, hourCycle, dayPeriods?.am, dayPeriods?.pm]);
    const previous = previewDate ? cachedPreview : cached;
    if (previous?.ordinal === ordinal && previous.position === position && previous.formatKey === formatKey) {
      return previous.activeSchedules?.get(minuteStart) ?? previous.inactiveSchedule;
    }

    const countryMethod = COUNTRY_METHODS.get(position.countryCode);
    const method = countryMethod?.method ?? REGIONAL_METHODS.get(timeZone) ?? "mwl";
    const asrFactor = countryMethod?.asrFactor ?? (method === "karachi" || method === "banuri" ? 2 : 1);
    const calculation = { method, timeZone, asrFactor };
    const clockPreferences = {
      locale, numberingSystem, hourCycle, dayPeriods, showSeconds: false,
      timeZoneChoice: timeZone ?? "device",
    };
    function formatTime(eventInstant) {
      const { timeParts } = projectClock(eventInstant, clockPreferences);
      return timeParts.map(({ value }) => value).join("");
    }

    const dailyInstants = prayerInstants(date, ordinal, position, calculation);
    const times = Object.fromEntries(PRAYER_EVENTS.map((name) => [
      name, dailyInstants[name] === null ? null : formatTime(dailyInstants[name]),
    ]));
    const inactiveSchedule = Object.values(times).some(Boolean) ? { times, active: null, adhanEvents: [] } : EMPTY_SCHEDULE;
    if (previewDate) {
      cachedPreview = { ordinal, position, formatKey, inactiveSchedule };
      return inactiveSchedule;
    }

    const activeSchedules = new Map();
    for (const name of ADHAN_PRAYERS) {
      const eventInstant = dailyInstants[name];
      if (eventInstant !== null && !activeSchedules.has(eventInstant)) {
        activeSchedules.set(eventInstant, { times, active: { name, instantMs: eventInstant } });
      }
    }

    // A solar event for an adjacent date can fall after midnight in the location's civil day.
    for (const adjacent of [ordinal - 1, ordinal + 1]) {
      const adjacentDate = ordinalToGregorian(adjacent);
      if (!adjacentDate) continue;
      const neighboringInstants = prayerInstants(adjacentDate, adjacent, position, calculation);
      for (const name of ADHAN_PRAYERS) {
        const eventInstant = neighboringInstants[name];
        if (eventInstant === null || activeSchedules.has(eventInstant)) continue;
        activeSchedules.set(eventInstant, {
          times: { ...times, [name]: formatTime(eventInstant) },
          active: { name, instantMs: eventInstant },
        });
      }
    }

    const adhanEvents = [...activeSchedules.values()].map(({ active }) => active)
      .sort((first, second) => first.instantMs - second.instantMs);
    for (const schedule of activeSchedules.values()) schedule.adhanEvents = adhanEvents;
    cached = { ordinal, position, formatKey, activeSchedules, inactiveSchedule: { ...inactiveSchedule, adhanEvents } };
    return activeSchedules.get(minuteStart) ?? cached.inactiveSchedule;
  };
}
