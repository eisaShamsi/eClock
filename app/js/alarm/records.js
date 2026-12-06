import { DEFAULT_ALARM_TIME, normalizeAlarmTime } from "./timing.js";
import { ALARM_TONES, DEFAULT_ALARM_TONE } from "./tones.js";

export const MAX_ALARMS = 4;
export const MAX_ALARM_NAME_LENGTH = 40;
const ID_PATTERN = /^[a-z0-9-]{1,48}$/;

export function normalizeAlarmRecord(record) {
  if (typeof record?.id !== "string" || !ID_PATTERN.test(record.id)) return null;
  return {
    id: record.id,
    enabled: record.enabled === true,
    time: normalizeAlarmTime(record.time) ?? DEFAULT_ALARM_TIME,
    tone: Object.hasOwn(ALARM_TONES, record.tone) ? record.tone : DEFAULT_ALARM_TONE,
    name: typeof record.name === "string" ? Array.from(record.name.trim()).slice(0, MAX_ALARM_NAME_LENGTH).join("") : "",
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
