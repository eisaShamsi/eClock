import { PRAYER_EVENTS } from "./hijri-calculator.js";

export const ADHAN_PRAYERS = Object.freeze(PRAYER_EVENTS.filter((name) => name !== "sunrise"));
const MILLISECONDS_PER_MINUTE = 60_000;
const MAX_HANDLED_MINUTES = 64;

export function createAdhanTiming() {
  const handledMinutes = new Set();

  return function shouldPlayAdhan(active, instantMs, canPlay) {
    const activeMinute = active?.instantMs;
    if (!ADHAN_PRAYERS.includes(active?.name)
        || !Number.isSafeInteger(activeMinute) || activeMinute % MILLISECONDS_PER_MINUTE !== 0
        || !Number.isFinite(instantMs) || instantMs < activeMinute
        || instantMs >= activeMinute + MILLISECONDS_PER_MINUTE || handledMinutes.has(activeMinute)) return false;

    // Consume this minute even when playback is unavailable so a refresh cannot start it again.
    handledMinutes.add(activeMinute);
    if (handledMinutes.size > MAX_HANDLED_MINUTES) {
      handledMinutes.delete(handledMinutes.values().next().value);
    }
    return canPlay === true;
  };
}
