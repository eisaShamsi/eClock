import { gregorianCivilOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { hijriDateOnCivilDay } from "../calendar/modes.js";
import { createClockProjector } from "../clock/format.js";
import { normalizePrayerAdjustments } from "./adjustments.js";
import { ADHAN_PRAYERS } from "./adhan-timing.js";
import { calculatePrayerHours, PRAYER_EVENTS } from "./hijri-calculator.js";

const UNIX_EPOCH = gregorianCivilOrdinal({ year: 1970, month: 1, day: 1 });
const MILLISECONDS_PER_DAY = 86_400_000;
const MILLISECONDS_PER_MINUTE = 60_000;
const EMPTY_EVENTS = Object.freeze([]);
const EMPTY_SCHEDULE = Object.freeze({ times: null, active: null, adhanEvents: EMPTY_EVENTS, prayerEvents: EMPTY_EVENTS });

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

function prayerInstants(date, ordinal, position, { method, timeZone, asrFactor }, adjustments) {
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
      ? midnightUtc + (Math.round(hour * 60) + (adjustments[event] ?? 0)) * MILLISECONDS_PER_MINUTE : null;
    return [event, eventInstant];
  }));
}

function prayerEventsFor(instants) {
  return ADHAN_PRAYERS.flatMap(name => instants[name] === null ? [] : [{ name, instantMs: instants[name] }]);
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

  return function projectSchedule(instantMs, position, preferences, previewDate = null) {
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

    const { locale, numberingSystem, hourCycle, dayPeriods, prayerAdjustments, alarms } = preferences;
    const adjustments = normalizePrayerAdjustments(prayerAdjustments);
    const includeAlarmDays = !previewDate && Array.isArray(alarms)
      && alarms.some(alarm => alarm.enabled && alarm.repeat === "prayer");
    const minuteStart = Math.floor(instantMs / MILLISECONDS_PER_MINUTE) * MILLISECONDS_PER_MINUTE;
    const formatKey = JSON.stringify([
      locale, numberingSystem, hourCycle, dayPeriods?.am, dayPeriods?.pm, adjustments, includeAlarmDays,
    ]);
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

    const dailyInstants = prayerInstants(date, ordinal, position, calculation, adjustments);
    const times = Object.fromEntries(PRAYER_EVENTS.map((name) => [
      name, dailyInstants[name] === null ? null : formatTime(dailyInstants[name]),
    ]));
    const inactiveSchedule = Object.values(times).some(Boolean) ? { ...EMPTY_SCHEDULE, times, method } : EMPTY_SCHEDULE;
    if (previewDate) {
      cachedPreview = { ordinal, position, formatKey, inactiveSchedule };
      return inactiveSchedule;
    }

    const activeSchedules = new Map();
    const prayerEvents = prayerEventsFor(dailyInstants);
    for (const active of prayerEvents) {
      if (activeSchedules.has(active.instantMs)) continue;
      activeSchedules.set(active.instantMs, { times, active, method });
    }

    // Prayers from adjacent dates can fall across midnight. Prayer-linked alarms also prepare several occurrences ahead.
    const offsets = includeAlarmDays ? [-1, 1, 2, 3] : [-1, 1];
    for (const offset of offsets) {
      const adjacent = ordinal + offset;
      const adjacentDate = ordinalToGregorian(adjacent);
      if (!adjacentDate) continue;
      const neighboringInstants = prayerInstants(adjacentDate, adjacent, position, calculation, adjustments);
      const neighboringEvents = prayerEventsFor(neighboringInstants);
      prayerEvents.push(...neighboringEvents);
      if (offset > 1) continue;
      for (const active of neighboringEvents) {
        const { name, instantMs } = active;
        if (activeSchedules.has(instantMs)) continue;
        activeSchedules.set(instantMs, {
          times: { ...times, [name]: formatTime(instantMs) }, active, method,
        });
      }
    }

    const adhanEvents = [...activeSchedules.values()].map(({ active }) => active)
      .sort((first, second) => first.instantMs - second.instantMs);
    prayerEvents.sort((first, second) => first.instantMs - second.instantMs);
    for (const schedule of activeSchedules.values()) Object.assign(schedule, { adhanEvents, prayerEvents });
    cached = { ordinal, position, formatKey, activeSchedules, inactiveSchedule: { ...inactiveSchedule, adhanEvents, prayerEvents } };
    return activeSchedules.get(minuteStart) ?? cached.inactiveSchedule;
  };
}
