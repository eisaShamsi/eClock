// Ephemerides adapted from Eisa Rashid ALSHAMSI’s Hijri Calendar v5, revision a35b13f.
// https://github.com/eisaShamsi/hijri-calendar/blob/a35b13f8f78ccd08ba5496b59eb261e6a683654c/site/hijri.js#L3151-L3353
// Jean Meeus, Astronomical Algorithms, 2nd ed., chapters 12, 22, 25 and 47.
export const DEGREES = Math.PI / 180;
export const DAY_MS = 86_400_000;
export const UNIX_EPOCH_JULIAN_DAY = 2440587.5;

const J2000 = 2451545;
const DAYS_PER_CENTURY = 36525;

// Table 47.A: coefficients of D, M, M′, F, longitude (millionth degree), distance (m).
const LONGITUDE_AND_DISTANCE = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
  [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
  [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
];

// Table 47.B: coefficients of D, M, M′, F and latitude (millionth degree).
const LATITUDE = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833], [0, 0, 1, -3, 777], [4, 0, -2, 1, 671],
  [2, 0, 0, -3, 607], [2, 0, 2, -1, 596], [2, -1, 1, -1, 491], [2, 0, -2, 1, -451],
  [0, 0, 3, -1, 439], [2, 0, 2, 1, 422], [2, 0, -3, -1, 421], [2, 1, -1, 1, -366],
  [2, 1, 0, 1, -351], [4, 0, 0, 1, 331], [2, -1, 1, 1, 315], [2, -2, 0, -1, 302],
  [0, 0, 1, 3, -283], [2, 1, 1, -1, -229], [1, 1, 0, -1, 223], [1, 1, 0, 1, 223],
  [0, 1, -2, -1, -220], [2, 1, -1, -1, -220], [1, 0, 1, 1, -185], [2, -1, -2, -1, 181],
  [0, 1, 2, 1, -177], [4, 0, -2, -1, 176], [4, -1, -1, -1, 166], [1, 0, 1, -1, -164],
  [4, 0, 1, -1, 132], [1, 0, -1, -1, -119], [4, -1, 0, -1, 115], [2, -2, 0, 1, 107],
];

export const normalizeDegrees = angle => ((angle % 360) + 360) % 360;
export const toJulianDay = instantMs => UNIX_EPOCH_JULIAN_DAY + instantMs / DAY_MS;

export function hasCoordinates(position) {
  return Number.isFinite(position?.latitude) && Math.abs(position.latitude) <= 90
    && Number.isFinite(position.longitude) && Math.abs(position.longitude) <= 180;
}

function deltaT(year) {
  if (year >= 2025) return 69.2 + 0.1 * (year - 2025);
  if (year >= 2015) return 67.6 + 0.17 * (year - 2015);
  if (year >= 2005) {
    const t = year - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  }
  if (year >= 1986) {
    const t = year - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4
      + 0.00002373599 * t ** 5;
  }
  if (year >= 1961) {
    const t = year - 1975;
    return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718;
  }
  if (year >= 1941) {
    const t = year - 1950;
    return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547;
  }
  if (year >= 1920) {
    const t = year - 1920;
    return 21.20 + 0.84493 * t - 0.0761 * t ** 2 + 0.0020936 * t ** 3;
  }
  if (year >= 1900) {
    const t = year - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  return -20 + 32 * ((year - 1820) / 100) ** 2;
}

function terrestrialCentury(julianDay) {
  const days = julianDay - J2000;
  return (days + deltaT(2000 + days / 365.25) / 86400) / DAYS_PER_CENTURY;
}

function meanObliquity(century) {
  return 23.43929111 - (46.815 * century + 0.00059 * century ** 2 - 0.001813 * century ** 3) / 3600;
}

function nutation(century) {
  const node = (125.04452 - 1934.136261 * century) * DEGREES;
  const sun = (280.4665 + 36000.7698 * century) * DEGREES;
  const moon = (218.3165 + 481267.8813 * century) * DEGREES;
  const longitude = (-17.20 * Math.sin(node) - 1.32 * Math.sin(2 * sun) - 0.23 * Math.sin(2 * moon)
    + 0.21 * Math.sin(2 * node)) / 3600;
  const obliquity = meanObliquity(century) + (9.20 * Math.cos(node) + 0.57 * Math.cos(2 * sun)
    + 0.10 * Math.cos(2 * moon) - 0.09 * Math.cos(2 * node)) / 3600;
  return { longitude, obliquity };
}

function equatorial(longitude, latitude, obliquity) {
  const λ = longitude * DEGREES;
  const β = latitude * DEGREES;
  const ε = obliquity * DEGREES;
  const ra = Math.atan2(Math.sin(λ) * Math.cos(ε) - Math.tan(β) * Math.sin(ε), Math.cos(λ));
  const dec = Math.asin(Math.sin(β) * Math.cos(ε) + Math.cos(β) * Math.sin(ε) * Math.sin(λ));
  return { longitude, ra, dec };
}

// Apparent geocentric position. Right ascension and declination are in radians.
export function apparentMoon(julianDay) {
  const t = terrestrialCentury(julianDay);
  const meanLongitude = normalizeDegrees(218.3164477 + 481267.88123421 * t - 0.0015786 * t ** 2
    + t ** 3 / 538841 - t ** 4 / 65194000);
  const elongation = normalizeDegrees(297.8501921 + 445267.1114034 * t - 0.0018819 * t ** 2
    + t ** 3 / 545868 - t ** 4 / 113065000) * DEGREES;
  const sunAnomaly = normalizeDegrees(357.5291092 + 35999.0502909 * t - 0.0001536 * t ** 2
    + t ** 3 / 24490000) * DEGREES;
  const moonAnomaly = normalizeDegrees(134.9633964 + 477198.8675055 * t + 0.0087414 * t ** 2
    + t ** 3 / 69699 - t ** 4 / 14712000) * DEGREES;
  const latitudeArgument = normalizeDegrees(93.2720950 + 483202.0175233 * t - 0.0036539 * t ** 2
    - t ** 3 / 3526000 + t ** 4 / 863310000) * DEGREES;
  const eccentricity = 1 - 0.002516 * t - 0.0000074 * t ** 2;
  const argument = (d, m, a, f) => d * elongation + m * sunAnomaly + a * moonAnomaly + f * latitudeArgument;
  const longitudeArgument = meanLongitude * DEGREES;
  const a1 = (119.75 + 131.849 * t) * DEGREES;
  const a2 = (53.09 + 479264.290 * t) * DEGREES;
  const a3 = (313.45 + 481266.484 * t) * DEGREES;
  let longitudeTerms = 3958 * Math.sin(a1) + 1962 * Math.sin(longitudeArgument - latitudeArgument) + 318 * Math.sin(a2);
  let distanceTerms = 0;
  let latitudeTerms = -2235 * Math.sin(longitudeArgument) + 382 * Math.sin(a3)
    + 175 * (Math.sin(a1 - latitudeArgument) + Math.sin(a1 + latitudeArgument))
    + 127 * Math.sin(longitudeArgument - moonAnomaly) - 115 * Math.sin(longitudeArgument + moonAnomaly);

  for (const [d, m, a, f, longitude, distance] of LONGITUDE_AND_DISTANCE) {
    const angle = argument(d, m, a, f);
    const factor = eccentricity ** Math.abs(m);
    longitudeTerms += longitude * factor * Math.sin(angle);
    distanceTerms += distance * factor * Math.cos(angle);
  }
  for (const [d, m, a, f, latitude] of LATITUDE) {
    latitudeTerms += latitude * eccentricity ** Math.abs(m) * Math.sin(argument(d, m, a, f));
  }
  const correction = nutation(t);
  const longitude = normalizeDegrees(meanLongitude + longitudeTerms / 1e6 + correction.longitude);
  return { ...equatorial(longitude, latitudeTerms / 1e6, correction.obliquity),
    distanceKm: 385000.56 + distanceTerms / 1000 };
}

export function apparentSun(julianDay) {
  const t = terrestrialCentury(julianDay);
  const meanLongitude = normalizeDegrees(280.46646 + 36000.76983 * t + 0.0003032 * t ** 2);
  const anomaly = normalizeDegrees(357.52911 + 35999.05029 * t - 0.0001537 * t ** 2) * DEGREES;
  const eccentricity = 0.016708634 - 0.000042037 * t - 0.0000001267 * t ** 2;
  const equation = (1.914602 - 0.004817 * t - 0.000014 * t ** 2) * Math.sin(anomaly)
    + (0.019993 - 0.000101 * t) * Math.sin(2 * anomaly) + 0.000289 * Math.sin(3 * anomaly);
  const node = (125.04 - 1934.136 * t) * DEGREES;
  const longitude = normalizeDegrees(meanLongitude + equation - 0.00569 - 0.00478 * Math.sin(node));
  const distanceAu = 1.000001018 * (1 - eccentricity ** 2) / (1 + eccentricity * Math.cos(anomaly + equation * DEGREES));
  return { ...equatorial(longitude, 0, meanObliquity(t) + 0.00256 * Math.cos(node)),
    distanceKm: distanceAu * 149597870.7 };
}

export function localSiderealAngle(julianDay, longitude) {
  const days = julianDay - J2000;
  const t = days / DAYS_PER_CENTURY;
  const correction = nutation(t);
  return normalizeDegrees(280.46061837 + 360.98564736629 * days + 0.000387933 * t ** 2 - t ** 3 / 38710000
    + correction.longitude * Math.cos(correction.obliquity * DEGREES) + longitude) * DEGREES;
}
