import { ADHAN_PRAYERS } from "./adhan-timing.js";

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;

export function projectNextPrayerCountdown(instantMs, adhanEvents) {
  if (!Number.isFinite(instantMs) || !Array.isArray(adhanEvents)) return null;

  let next = null;
  for (const event of adhanEvents) {
    if (ADHAN_PRAYERS.includes(event?.name) && Number.isFinite(event.instantMs)
        && event.instantMs > instantMs && (next === null || event.instantMs < next.instantMs)) {
      next = event;
    }
  }
  if (next === null) return null;

  const wholeMinutes = Math.ceil((next.instantMs - instantMs) / MILLISECONDS_PER_MINUTE);
  return {
    name: next.name,
    instantMs: next.instantMs,
    hours: Math.floor(wholeMinutes / MINUTES_PER_HOUR),
    minutes: wholeMinutes % MINUTES_PER_HOUR,
  };
}
