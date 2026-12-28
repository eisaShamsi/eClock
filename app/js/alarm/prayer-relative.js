import { ADHAN_PRAYERS } from "../prayer/adhan-timing.js";

export const DEFAULT_ALARM_PRAYER = "fajr";
export const PRAYER_ALARM_OFFSET_LIMIT = 120;
const MILLISECONDS_PER_MINUTE = 60_000;

export function isAlarmPrayer(value) {
  return ADHAN_PRAYERS.includes(value);
}

export function isPrayerAlarmOffset(value) {
  return Number.isInteger(value) && Math.abs(value) <= PRAYER_ALARM_OFFSET_LIMIT;
}

export function projectPrayerAlarmInstants(alarm, prayerEvents) {
  if (alarm.enabled !== true || alarm.repeat !== "prayer" || !isAlarmPrayer(alarm.prayer)
      || !isPrayerAlarmOffset(alarm.prayerOffset) || !Array.isArray(prayerEvents)) return [];

  const offsetMs = alarm.prayerOffset * MILLISECONDS_PER_MINUTE;
  const instants = new Set();
  for (const event of prayerEvents) {
    if (event?.name === alarm.prayer && Number.isSafeInteger(event.instantMs)
        && event.instantMs % MILLISECONDS_PER_MINUTE === 0) {
      const instant = event.instantMs + offsetMs;
      if (Number.isSafeInteger(instant)) instants.add(instant);
    }
  }
  return [...instants].sort((a, b) => a - b);
}
