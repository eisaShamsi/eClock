import { gregorianCivilOrdinal } from "../calendar/gregorian.js";

// Meeus solar equations and prayer profiles used by Eisa Rashid ALSHAMSI's Hijri Calendar.
// https://github.com/eisaShamsi/hijri-calendar/blob/0436e32a4bf12e70bea8d3bc0d2d32893f990dd6/prayer-times.js
const RADIANS = Math.PI / 180;
const MINUTES_PER_HOUR = 60;
const DEGREES_PER_HOUR = 15;
const JULIAN_DAY_J2000 = 2451545;
const JULIAN_CENTURY_DAYS = 36525;

export const PRAYER_EVENTS = Object.freeze(["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]);

const PROFILES = {
  mwl: { fajrAngle: 18, ishaAngle: 17 },
  egyptian: { fajrAngle: 19.5, ishaAngle: 17.5 },
  karachi: { fajrAngle: 18, ishaAngle: 18 },
  ummAlQura: { fajrAngle: 18.5, ishaMinutes: 90, ramadanIshaMinutes: 120 },
  isna: { fajrAngle: 15, ishaAngle: 15 },
  tehran: { fajrAngle: 17.7, ishaAngle: 14, maghribAngle: 4.5 },
  qom: { fajrAngle: 16, ishaAngle: 14, maghribAngle: 4 },
  uae: {
    fajrAngle: 18.2,
    ishaAngle: 18.2,
    margins: { sunrise: -2, dhuhr: 1.25, asr: 0.5, maghrib: 1.5, isha: -1 },
  },
  sharjah: {
    fajrAngle: 18.2,
    ishaAngle: 18.2,
    margins: { fajr: -2, sunrise: -4, dhuhr: 0.25, asr: -1, maghrib: -2, isha: -3 },
  },
  kuwait: { fajrAngle: 18, ishaAngle: 17.5 },
  qatar: { fajrAngle: 18, ishaAngle: 17.5 },
  turkey: { fajrAngle: 18, ishaAngle: 17 },
  algeria: { fajrAngle: 18, ishaAngle: 17 },
  tunisia: { fajrAngle: 18, ishaAngle: 18 },
  morocco: { fajrAngle: 19, ishaAngle: 17, margins: { maghrib: 5 } },
  jordan: { fajrAngle: 18, ishaAngle: 18 },
  france: { fajrAngle: 12, ishaAngle: 12 },
  singapore: { fajrAngle: 20, ishaAngle: 18 },
  malaysia: { fajrAngle: 20, ishaAngle: 18 },
  indonesia: { fajrAngle: 20, ishaAngle: 18 },
  palestine: { fajrAngle: 19.5, ishaAngle: 17.5 },
  libya: { fajrAngle: 19.5, ishaAngle: 17.5 },
};

export const PRAYER_METHODS = Object.freeze(Object.keys(PROFILES));

function radiansInTurn(degrees) {
  return ((degrees % 360 + 360) % 360) * RADIANS;
}

function solarPosition(ordinal) {
  const century = (ordinal - JULIAN_DAY_J2000) / JULIAN_CENTURY_DAYS;
  const centurySquared = century * century;
  const meanLongitude = radiansInTurn(280.46646 + 36000.76983 * century + 0.0003032 * centurySquared);
  const anomaly = radiansInTurn(357.52911 + 35999.05029 * century - 0.0001537 * centurySquared);
  const eccentricity = 0.016708634 - 0.000042037 * century - 0.0000001267 * centurySquared;
  const center = (1.914602 - 0.004817 * century - 0.000014 * centurySquared) * Math.sin(anomaly)
    + (0.019993 - 0.000101 * century) * Math.sin(2 * anomaly)
    + 0.000289 * Math.sin(3 * anomaly);
  const nutation = (125.04 - 1934.136 * century) * RADIANS;
  const apparentLongitude = meanLongitude + (center - 0.00569 - 0.00478 * Math.sin(nutation)) * RADIANS;
  const obliquity = (23.439291 - 0.013004167 * century + 0.00256 * Math.cos(nutation)) * RADIANS;

  const declination = Math.asin(Math.sin(obliquity) * Math.sin(apparentLongitude));
  const tangentSquared = Math.tan(obliquity / 2) ** 2;
  const equationOfTime = 4 / RADIANS * (
    tangentSquared * Math.sin(2 * meanLongitude)
    - 2 * eccentricity * Math.sin(anomaly)
    + 4 * eccentricity * tangentSquared * Math.sin(anomaly) * Math.cos(2 * meanLongitude)
    - 0.5 * tangentSquared ** 2 * Math.sin(4 * meanLongitude)
    - 1.25 * eccentricity ** 2 * Math.sin(2 * anomaly)
  );
  return { declination, equationOfTime };
}

function applyMissingTwilights(times, sunset, profile, highLatitude) {
  if (times.sunrise === null || sunset === null || (times.fajr !== null && times.isha !== null)) return;
  const night = 24 - (sunset - times.sunrise);
  let fractionOfNight;
  switch (highLatitude) {
    case "middleOfNight":
      fractionOfNight = 1 / 2;
      break;
    case "oneSeventhNight":
      fractionOfNight = 1 / 7;
      break;
    case "angleBased":
      times.fajr ??= times.sunrise - (profile.fajrAngle / 60) * night;
      times.isha ??= sunset + ((profile.ishaAngle ?? 17) / 60) * night;
      return;
    default:
      return;
  }
  times.fajr ??= times.sunrise - fractionOfNight * night;
  times.isha ??= sunset + fractionOfNight * night;
}

// Hours relative to UTC midnight on the given civil date. Hours may fall outside 0–24.
export function calculatePrayerHours(date, { latitude, longitude, elevation = 0 } = {}, {
  method = "mwl", asrFactor = 1, highLatitude = "none", isRamadan = false,
} = {}) {
  const ordinal = date ? gregorianCivilOrdinal(date) : null;
  if (ordinal === null || !Number.isFinite(latitude) || Math.abs(latitude) > 90
      || !Number.isFinite(longitude) || Math.abs(longitude) > 180
      || !Number.isFinite(elevation) || elevation < 0) {
    return Object.fromEntries(PRAYER_EVENTS.map(event => [event, null]));
  }

  const profile = Object.hasOwn(PROFILES, method) ? PROFILES[method] : PROFILES.mwl;
  const { declination, equationOfTime } = solarPosition(ordinal);
  const longitudeHours = longitude / DEGREES_PER_HOUR;
  const noon = 12 - longitudeHours - equationOfTime / MINUTES_PER_HOUR;
  const latitudeRadians = latitude * RADIANS;
  const sineProduct = Math.sin(latitudeRadians) * Math.sin(declination);
  const cosineProduct = Math.cos(latitudeRadians) * Math.cos(declination);

  function timeAtAltitude(altitude, afternoon) {
    const cosine = (Math.sin(altitude) - sineProduct) / cosineProduct;
    if (!Number.isFinite(cosine) || Math.abs(cosine) > 1) return null;

    const hourDistance = Math.acos(cosine) / RADIANS / DEGREES_PER_HOUR;
    return afternoon ? noon + hourDistance : noon - hourDistance;
  }

  const horizon = -(0.8333 + 0.0347 * Math.sqrt(elevation)) * RADIANS;
  const sunset = timeAtAltitude(horizon, true);
  const shadowRatio = asrFactor === 2 ? 2 : 1;
  const asrAltitude = Math.atan(1 / (shadowRatio + Math.tan(Math.abs(latitudeRadians - declination))));
  const maghrib = profile.maghribAngle === undefined ? sunset : timeAtAltitude(-profile.maghribAngle * RADIANS, true);

  let isha = null;
  if (profile.ishaAngle !== undefined) {
    isha = timeAtAltitude(-profile.ishaAngle * RADIANS, true);
  } else if (maghrib !== null) {
    const minutes = isRamadan ? profile.ramadanIshaMinutes : profile.ishaMinutes;
    isha = maghrib + minutes / MINUTES_PER_HOUR;
  }

  const times = {
    fajr: timeAtAltitude(-profile.fajrAngle * RADIANS, false),
    sunrise: timeAtAltitude(horizon, false),
    dhuhr: noon + 1 / MINUTES_PER_HOUR,
    asr: timeAtAltitude(asrAltitude, true),
    maghrib,
    isha,
  };

  for (const [event, minutes] of Object.entries(profile.margins ?? {})) {
    if (times[event] !== null) times[event] += minutes / MINUTES_PER_HOUR;
  }

  applyMissingTwilights(times, sunset, profile, highLatitude);
  return times;
}
