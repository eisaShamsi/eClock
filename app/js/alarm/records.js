import { DEFAULT_ALARM_TIME, normalizeAlarmDate, normalizeAlarmTime } from "./timing.js";
import { ALARM_TONES, DEFAULT_ALARM_TONE } from "./tones.js";
import { DEFAULT_ALARM_PRAYER, isAlarmPrayer, isPrayerAlarmOffset } from "./prayer-relative.js";

export const MAX_ALARMS = 4;
export const MAX_ALARM_NAME_LENGTH = 40;
export const ALARM_REPEAT_MODES = Object.freeze(["once", "daily", "weekly", "prayer"]);
const ID_PATTERN = /^[a-z0-9-]{1,48}$/;

export function normalizeAlarmWeekdays(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(day => Number.isInteger(day) && day >= 0 && day <= 6))].sort((a, b) => a - b);
}

export function normalizeAlarmRecord(record) {
  if (typeof record?.id !== "string" || !ID_PATTERN.test(record.id)) return null;
  const repeat = ALARM_REPEAT_MODES.includes(record.repeat) ? record.repeat : "daily";
  const date = repeat === "once" ? normalizeAlarmDate(record.date) : null;
  const weekdays = normalizeAlarmWeekdays(record.weekdays);
  const validPrayer = isAlarmPrayer(record.prayer);
  const validOffset = isPrayerAlarmOffset(record.prayerOffset);
  return {
    id: record.id,
    enabled: record.enabled === true && (repeat !== "once" || date !== null)
      && (repeat !== "weekly" || weekdays.length > 0) && (repeat !== "prayer" || (validPrayer && validOffset)),
    time: normalizeAlarmTime(record.time) ?? DEFAULT_ALARM_TIME,
    tone: Object.hasOwn(ALARM_TONES, record.tone) ? record.tone : DEFAULT_ALARM_TONE,
    name: typeof record.name === "string" ? Array.from(record.name.trim()).slice(0, MAX_ALARM_NAME_LENGTH).join("") : "",
    repeat,
    weekdays,
    date,
    ...(repeat === "prayer" && {
      prayer: validPrayer ? record.prayer : DEFAULT_ALARM_PRAYER,
      prayerOffset: validOffset ? record.prayerOffset : 0,
    }),
  };
}

export function normalizeAlarmRecords(records, legacyAlarm) {
  if (!Array.isArray(records)) {
    const legacy = normalizeAlarmRecord({ ...legacyAlarm, id: "alarm-1" });
    const customized = legacy.enabled || legacy.time !== DEFAULT_ALARM_TIME || legacy.tone !== DEFAULT_ALARM_TONE;
    return customized ? [legacy] : [];
  }

  const byId = new Map();
  for (const value of records) {
    const alarm = normalizeAlarmRecord(value);
    if (alarm && !byId.has(alarm.id)) byId.set(alarm.id, alarm);
    if (byId.size === MAX_ALARMS) break;
  }
  return [...byId.values()];
}
