import { DEGREES, apparentMoon, apparentSun, hasCoordinates, localSiderealAngle, normalizeDegrees,
  toJulianDay } from "./ephemeris.js";

const PHASES = ["new", "waxingCrescent", "firstQuarter", "waxingGibbous", "full",
  "waningGibbous", "lastQuarter", "waningCrescent"];
const EARTH_RADIUS_KM = 6378.137;
const EARTH_ECCENTRICITY_SQUARED = 0.00669437999014;

const subtract = ([x, y, z], [a, b, c]) => [x - a, y - b, z - c];
const dot = ([x, y, z], [a, b, c]) => x * a + y * b + z * c;
const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];

function direction(ascension, declination) {
  const radius = Math.cos(declination);
  return [radius * Math.cos(ascension), radius * Math.sin(ascension), Math.sin(declination)];
}

function positionVector({ ra, dec, distanceKm }) {
  return direction(ra, dec).map(component => component * distanceKm);
}

function sitePosition(julianDay, { latitude, longitude, elevation }) {
  const sidereal = localSiderealAngle(julianDay, longitude);
  const lat = latitude * DEGREES;
  const zenith = direction(sidereal, lat);
  const height = Number.isFinite(elevation) ? elevation / 1000 : 0;
  const radius = EARTH_RADIUS_KM / Math.sqrt(1 - EARTH_ECCENTRICITY_SQUARED * Math.sin(lat) ** 2);
  const [x, y, z] = zenith;
  return { zenith, observer: [x * (radius + height), y * (radius + height),
    z * (radius * (1 - EARTH_ECCENTRICITY_SQUARED) + height)] };
}

function lightRotation(lineOfSight, moonToSun, zenith, waxing) {
  const distance = Math.hypot(...lineOfSight);
  const forward = lineOfSight.map(component => component / distance);
  const right = cross(forward, zenith);
  if (Math.hypot(...right) < 1e-8) return undefined;
  const up = cross(right, forward);
  const angle = Math.atan2(-dot(moonToSun, up), dot(moonToSun, right)) / DEGREES;
  // The unrotated face lights the right on waxing phases and the left on waning phases.
  return normalizeDegrees(angle - (waxing ? 0 : 180) + 180) - 180;
}

// Uses the apparent Sun–Moon–observer angle for illumination and longitude for phase progression.
// Orientation is a clockwise rotation from the canonical face and is omitted without a site.
export function calculateLunarPhase(instantMs, position) {
  if (!Number.isFinite(instantMs) || !Number.isFinite(new Date(instantMs).getTime())) return null;
  const julianDay = toJulianDay(instantMs);
  const moon = apparentMoon(julianDay);
  const sun = apparentSun(julianDay);
  const elongation = normalizeDegrees(moon.longitude - sun.longitude);
  const phase = PHASES[Math.round(elongation / 45) % PHASES.length];
  const waxing = elongation < 180;

  const site = hasCoordinates(position) ? sitePosition(julianDay, position) : null;
  const moonPosition = positionVector(moon);
  const lineOfSight = subtract(moonPosition, site?.observer ?? [0, 0, 0]);
  const moonToSun = subtract(positionVector(sun), moonPosition);
  const cosine = -dot(moonToSun, lineOfSight) / (Math.hypot(...moonToSun) * Math.hypot(...lineOfSight));
  const illumination = Math.max(0, Math.min(1, (1 + cosine) / 2));
  const rotationDeg = site && lightRotation(lineOfSight, moonToSun, site.zenith, waxing);
  return { phase, illumination, waxing, ...(Number.isFinite(rotationDeg) ? { rotationDeg } : {}) };
}
