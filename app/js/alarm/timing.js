import { gregorianCivilOrdinal } from "../calendar/gregorian.js";

export const DEFAULT_ALARM_TIME = "07:00";

const RECEIPT_KEY = "eclock.alarm.lastOccurrence";
const MAX_SESSION_OCCURRENCES = 64;
const MINUTES_PER_DAY = 1440;
const MILLISECONDS_PER_MINUTE = 60_000;

export function normalizeAlarmTime(value) {
  if (typeof value !== "string") return null;
  const match = /^([0-9]{1,2}):([0-9]{2})$/.exec(value.trim());
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function civilDay(year, month, day) {
  return [String(year).padStart(4, "0"), String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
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
  let timeZone;
  let formatter;
  let armed = false;
  let configuration;

  function suspend() {
    armed = false;
    configuration = undefined;
  }

  function zonedMinute(instantMs, zone) {
    const date = new Date(instantMs);
    if (!Number.isFinite(date.getTime())) return null;
    if (zone === "device") return deviceMinute(date);

    if (zone !== timeZone) {
      timeZone = zone;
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

  function isRepeatedMinute(instantMs, zone, minute) {
    const civil = civilMinuteNumber(minute);
    const yesterday = zonedMinute(instantMs - MINUTES_PER_DAY * MILLISECONDS_PER_MINUTE, zone);
    if (!yesterday) return false;
    const backwardShift = civilMinuteNumber(yesterday) + MINUTES_PER_DAY - civil;
    if (!(backwardShift > 0)) return false;

    // Check the earlier occurrence at the old offset, including non-hour DST transitions.
    const earlier = zonedMinute(instantMs - backwardShift * MILLISECONDS_PER_MINUTE, zone);
    return earlier !== null && civilMinuteNumber(earlier) === civil;
  }

  function isDue(snapshot, { enabled, time } = {}, canPlay = true) {
    const alarmTime = normalizeAlarmTime(time);
    const { instantMs, effectiveTimeZone: zone } = snapshot ?? {};
    if (enabled !== true || !alarmTime || !Number.isFinite(instantMs) || typeof zone !== "string") {
      suspend();
      return false;
    }
    const minute = zonedMinute(instantMs, zone);
    if (!minute) {
      suspend();
      return false;
    }

    const currentConfiguration = `${zone} ${alarmTime}`;
    if (currentConfiguration !== configuration) {
      armed = false;
      configuration = currentConfiguration;
    }
    if (clockTime(minute) !== alarmTime) {
      armed = canPlay === true;
      return false;
    }

    // A repeated wall-clock minute shares the same receipt, including during a DST fold.
    const occurrence = `${civilDay(minute.year, minute.month, minute.day)}T${alarmTime}`;
    if (handled.has(occurrence) || readReceipt(storage, receiptKey) === occurrence) return false;
    handled.add(occurrence);
    if (handled.size > MAX_SESSION_OCCURRENCES) handled.delete(handled.values().next().value);
    try {
      storage?.setItem(receiptKey, occurrence);
    } catch {
      // A restricted storage session can still prevent duplicate playback in memory.
    }

    // Background system delivery can already have sounded before this first sample.
    return armed && canPlay === true && !isRepeatedMinute(instantMs, zone, minute);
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
