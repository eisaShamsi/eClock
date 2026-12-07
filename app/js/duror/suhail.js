import { gregorianToOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";

// Zayed Z-2 anchors and legacy reference locations from Eisa Rashid ALSHAMSI's Hijri Calendar v5.0.
// https://github.com/eisaShamsi/hijri-calendar/blob/a35b13f8f78ccd08ba5496b59eb261e6a683654c/site/hijri.js#L1577-L1667
export const SUHAIL_REFERENCE = Object.freeze({ month: 8, day: 15 });

const ANCHORS = [
  { latitude: 12, month: 7, day: 26, daysPerDegree: 1.60 },
  { latitude: 17, month: 8, day: 3, daysPerDegree: 2.00 },
  { latitude: 23, ...SUHAIL_REFERENCE, daysPerDegree: 1.29 },
  { latitude: 30, month: 8, day: 24, daysPerDegree: 2.67 },
  { latitude: 36, month: 9, day: 9 },
];

const REFERENCE_CITIES = [
  [12.8, 45.0, 8, 7],
  [15.4, 44.2, 8, 11],
  [17.0, 54.1, 8, 14],
  [20.0, 41.5, 8, 25],
  [21.4, 39.8, 8, 27],
  [23.6, 58.5, 8, 29],
  [24.5, 54.7, 8, 30],
  [24.7, 46.7, 8, 31],
  [25.3, 55.4, 9, 1],
  [25.3, 51.5, 9, 1],
  [26.2, 50.6, 9, 3],
  [29.4, 48.0, 9, 8],
  [30.5, 47.8, 9, 12],
  [31.8, 35.2, 9, 15],
  [33.3, 44.4, 9, 19],
  [33.5, 36.3, 9, 20],
];

function zayedDate(latitude) {
  const anchor = ANCHORS.findLast(item => item.latitude <= latitude);
  const { month, day } = anchor;
  if (anchor.daysPerDegree === undefined) return { month, day, source: "zayed" };

  const offset = Math.round(anchor.daysPerDegree * (latitude - anchor.latitude));
  const ordinal = gregorianToOrdinal({ year: 2025, month, day }) + offset;
  const date = ordinalToGregorian(ordinal);
  return { month: date.month, day: date.day, source: "zayed" };
}

export function getSuhailRegion(latitude, longitude) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 37
      || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;

  if (latitude >= 12 && latitude <= 36) return zayedDate(latitude);

  let nearestDistance = Infinity;
  let nearestDate;
  for (const [cityLatitude, cityLongitude, month, day] of REFERENCE_CITIES) {
    const distance = (cityLatitude - latitude) ** 2 + (cityLongitude - longitude) ** 2;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestDate = { month, day, source: "reference-city" };
    }
  }
  return nearestDate;
}
