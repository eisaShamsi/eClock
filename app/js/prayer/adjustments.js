import { ADHAN_PRAYERS } from "./adhan-timing.js";

export const MIN_PRAYER_ADJUSTMENT = -30;
export const MAX_PRAYER_ADJUSTMENT = 30;

const NO_ADJUSTMENTS = Object.freeze(Object.fromEntries(ADHAN_PRAYERS.map(name => [name, 0])));

export function normalizePrayerAdjustments(values) {
  if (!values || typeof values !== "object") return NO_ADJUSTMENTS;

  const adjustments = {};
  for (const name of ADHAN_PRAYERS) {
    const offset = Object.hasOwn(values, name) ? values[name] : 0;
    adjustments[name] = Number.isInteger(offset) && offset >= MIN_PRAYER_ADJUSTMENT && offset <= MAX_PRAYER_ADJUSTMENT
      ? offset || 0 : 0;
  }
  return Object.freeze(adjustments);
}
