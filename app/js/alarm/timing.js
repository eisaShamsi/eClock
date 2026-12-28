import { gregorianCivilOrdinal, gregorianToOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { weekdayFromOrdinal } from "../calendar/shared.js";

export const DEFAULT_ALARM_TIME = "07:00";

const RECEIPT_KEY = "eclock.alarm.lastOccurrence";
const MAX_SESSION_OCCURRENCES = 64;
const MINUTES_PER_DAY = 1440;
const MILLISECONDS_PER_MINUTE = 60_000;
const UNIX_EPOCH_MINUTE = gregorianCivilOrdinal({ year: 1970, month: 1, day: 1 }) * MINUTES_PER_DAY;
let formatterZone;
let formatter;

export function normalizeAlarmTime(value) {
  if (typeof value !== "string") return null;
  const match = /^([0-9]{1,2}):([0-9]{2})$/.exec(value.trim());
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function civilDay(year, month, day) {
  return [String(year).padStart(4, "0"), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
}

export function normalizeAlarmDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return gregorianToOrdinal({ year, month, day }) === null ? null : value;
}

function deviceMinute(date) {
  return {
    year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(),
    hour: date.getHours(), minute: date.getMinutes(),
  };
}

function clockTime({ hour, minute }) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function civilMinuteNumber(fields) {
  const day = gregorianCivilOrdinal(fields);
  return day === null ? NaN : day * MINUTES_PER_DAY + fields.hour * 60 + fields.minute;
}

export function zonedAlarmMinute(instantMs, zone) {
  const date = new Date(instantMs);
  if (!Number.isFinite(date.getTime())) return null;
  if (zone === "device") return deviceMinute(date);

  if (zone !== formatterZone || formatter === undefined) {
    formatterZone = zone;
    try {
      formatter = new Intl.DateTimeFormat("en-GB", {
        calendar: "gregory", numberingSystem: "latn", timeZone: zone,
        year: "numeric", month: "numeric", day: "numeric",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      formatter = null;
    }
  }
  if (!formatter) return null;

  const fields = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return {
    year: Number(fields.year), month: Number(fields.month), day: Number(fields.day),
    hour: Number(fields.hour) % 24, minute: Number(fields.minute),
  };
}

export function nextOneTimeAlarmDate(instantMs, zone, time) {
  const now = zonedAlarmMinute(instantMs, zone);
  const target = normalizeAlarmTime(time);
  if (!now || !target) return null;
  const ordinal = gregorianToOrdinal(now);
  if (ordinal === null) return null;
  const [hour, minute] = target.split(":").map(Number);

  // Compare real instants so a DST gap is skipped and a fold uses its first occurrence.
  for (let dayOffset = 0; dayOffset <= 2; dayOffset++) {
    const day = ordinalToGregorian(ordinal + dayOffset);
    if (!day) break;
    const civil = civilMinuteNumber({ ...day, hour, minute });
    const nominal = civil - UNIX_EPOCH_MINUTE;
    const probes = [nominal - MINUTES_PER_DAY, nominal, nominal + MINUTES_PER_DAY];
    const instants = probes.flatMap(probe => {
      const reading = zonedAlarmMinute(probe * MILLISECONDS_PER_MINUTE, zone);
      if (!reading) return [];
      const offset = civilMinuteNumber(reading) - (probe + UNIX_EPOCH_MINUTE);
      const candidate = (nominal - offset) * MILLISECONDS_PER_MINUTE;
      const resolved = zonedAlarmMinute(candidate, zone);
      return resolved && civilMinuteNumber(resolved) === civil ? [candidate] : [];
    });
    if (instants.length && Math.min(...instants) > instantMs) return civilDay(day.year, day.month, day.day);
  }
  return null;
}

export function hasMissedOneTimeAlarm(alarm, minute) {
  if (!minute || alarm.repeat !== "once" || !alarm.date) return false;
  return `${civilDay(minute.year, minute.month, minute.day)}T${clockTime(minute)}` > `${alarm.date}T${alarm.time}`;
}

export function alarmScheduleKey({ time, repeat = "daily", weekdays, date, prayer, prayerOffset }) {
  if (repeat === "prayer") return JSON.stringify([repeat, prayer, prayerOffset]);
  return JSON.stringify([time, repeat, repeat === "weekly" ? weekdays : null, repeat === "once" ? date : null]);
}

function readReceipt(storage, receiptKey) {
  try {
    return storage?.getItem(receiptKey);
  } catch {
    return null;
  }
}

export function createAlarmTiming({ storage, alarmId = "alarm-1" } = {}) {
  const receiptKey = alarmId === "alarm-1" ? RECEIPT_KEY : `${RECEIPT_KEY}.${alarmId}`;
  const handled = new Set();
  let armed = false;
  let armedPrayerInstant;
  let configuration;

  function suspend() {
    armed = false;
    armedPrayerInstant = undefined;
    configuration = undefined;
  }

  function observeConfiguration(key) {
    if (configuration === key) return;
    suspend();
    configuration = key;
  }

  function recordOccurrence(occurrence) {
    if (handled.has(occurrence) || readReceipt(storage, receiptKey) === occurrence) return false;
    handled.add(occurrence);
    if (handled.size > MAX_SESSION_OCCURRENCES) handled.delete(handled.values().next().value);
    try {
      storage?.setItem(receiptKey, occurrence);
    } catch {
      // A restricted storage session can still prevent duplicate playback in memory.
    }
    return true;
  }

  function isPrayerAlarmDue(instantMs, alarm, canPlay, prayerInstants) {
    observeConfiguration(alarmScheduleKey(alarm));
    const minute = Math.floor(instantMs / MILLISECONDS_PER_MINUTE) * MILLISECONDS_PER_MINUTE;
    const next = prayerInstants.find(instant => instant >= minute);
    if (next !== minute) {
      armedPrayerInstant = canPlay === true ? next : undefined;
      return false;
    }
    // Require an earlier visible sample with this same forecast, including after a location change.
    const wasArmed = armedPrayerInstant === next;
    armedPrayerInstant = undefined;
    return recordOccurrence(`prayer:${next}`) && wasArmed && canPlay === true;
  }

  function isRepeatedMinute(instantMs, zone, minute) {
    const civil = civilMinuteNumber(minute);
    const yesterday = zonedAlarmMinute(instantMs - MINUTES_PER_DAY * MILLISECONDS_PER_MINUTE, zone);
    if (!yesterday) return false;
    const backwardShift = civilMinuteNumber(yesterday) + MINUTES_PER_DAY - civil;
    if (!(backwardShift > 0)) return false;

    // Check the earlier occurrence at the old offset, including non-hour DST transitions.
    const earlier = zonedAlarmMinute(instantMs - backwardShift * MILLISECONDS_PER_MINUTE, zone);
    return earlier !== null && civilMinuteNumber(earlier) === civil;
  }

  function isDue(snapshot, alarm = {}, canPlay = true, prayerInstants = []) {
    const { enabled, time, repeat, weekdays, date } = alarm;
    const { instantMs, effectiveTimeZone: zone } = snapshot ?? {};
    if (enabled !== true || !Number.isFinite(instantMs)) {
      suspend();
      return false;
    }
    if (repeat === "prayer") return isPrayerAlarmDue(instantMs, alarm, canPlay, prayerInstants);
    const alarmTime = normalizeAlarmTime(time);
    if (!alarmTime || typeof zone !== "string") {
      suspend();
      return false;
    }
    const minute = zonedAlarmMinute(instantMs, zone);
    if (!minute) {
      suspend();
      return false;
    }

    observeConfiguration(`${zone} ${alarmScheduleKey(alarm)}`);
    const day = civilDay(minute.year, minute.month, minute.day);
    const selected = repeat === "once" ? day === date
      : repeat !== "weekly" || weekdays?.includes(weekdayFromOrdinal(gregorianCivilOrdinal(minute)));
    if (clockTime(minute) !== alarmTime || !selected) {
      armed = canPlay === true;
      return false;
    }

    // A repeated wall-clock minute shares the same receipt, including during a DST fold.
    // Background system delivery can already have sounded before this first sample.
    return recordOccurrence(`${day}T${alarmTime}`) && armed && canPlay === true
      && !isRepeatedMinute(instantMs, zone, minute);
  }

  function forget() {
    try {
      storage?.removeItem(receiptKey);
    } catch {
      // The removed alarm no longer participates in playback.
    }
  }

  return { isDue, suspend, forget };
}
