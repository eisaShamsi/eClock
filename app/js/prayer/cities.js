import { CITY_DATA } from "./geonames-cities.js";

const FEATURED_CITY_COUNT = 8;
const EARTH_RADIUS_KM = 6371;
const RADIANS = Math.PI / 180;

let recordsById;
let searchIndex;
const citiesByRecord = new WeakMap();

function cityFromRecord(record) {
  if (!citiesByRecord.has(record)) {
    const [id, name, countryCode, latitude, longitude, timeZone, elevation, , arabicName = null] = record;
    citiesByRecord.set(record, Object.freeze({
      id, name, arabicName, countryCode, latitude, longitude, timeZone, elevation,
    }));
  }
  return citiesByRecord.get(record);
}

export function getCity(id) {
  if (typeof id !== "string" || !id) return null;
  recordsById ??= new Map(CITY_DATA.map(record => [record[0], record]));
  const record = recordsById.get(id);
  return record ? cityFromRecord(record) : null;
}

export function getCityName(city, locale = "") {
  if (!city) return "";
  return /^ar(?:-|$)/iu.test(locale) && city.arabicName ? city.arabicName : city.name;
}

function normalizeName(value) {
  return value.normalize("NFKD").toLowerCase()
    .replace(/[\p{M}\u0640]/gu, "")
    .replace(/ى/gu, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function searchEntries() {
  searchIndex ??= CITY_DATA.map((record) => {
    const [, name, countryCode, , , , , asciiName, arabicName] = record;
    const names = [...new Set([name, asciiName, arabicName].filter(Boolean).map(normalizeName))];
    return {
      record,
      names,
      compactNames: names.map(value => value.replaceAll(" ", "")),
      terms: [...names, countryCode.toLowerCase()],
    };
  });
  return searchIndex;
}

export function searchCities(query = "", limit = 20) {
  if (!Number.isSafeInteger(limit) || limit < 1) return [];
  const needle = normalizeName(query);
  if (!needle) return CITY_DATA.slice(0, Math.min(limit, FEATURED_CITY_COUNT)).map(cityFromRecord);

  const tokens = needle.split(" ");
  const compactNeedle = needle.replaceAll(" ", "");
  const exact = [];
  const prefixes = [];
  const partial = [];
  for (const { record, names, compactNames, terms } of searchEntries()) {
    if (names.includes(needle) || compactNames.includes(compactNeedle)) {
      if (exact.length < limit) exact.push(record);
    } else if (names.some(name => name.startsWith(needle))) {
      if (prefixes.length < limit) prefixes.push(record);
    } else if (partial.length < limit && tokens.every(token => terms.some(term => term.includes(token)))) {
      partial.push(record);
    }
  }

  return [...exact, ...prefixes, ...partial].slice(0, limit).map(cityFromRecord);
}

export function findNearestCity(latitude, longitude, maxDistanceKm = 60) {
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90
      || !Number.isFinite(longitude) || Math.abs(longitude) > 180
      || !Number.isFinite(maxDistanceKm) || maxDistanceKm < 0) return null;

  const latitudeRadians = latitude * RADIANS;
  const longitudeRadians = longitude * RADIANS;
  const latitudeCosine = Math.cos(latitudeRadians);
  const maxAngle = Math.min(maxDistanceKm / EARTH_RADIUS_KM, Math.PI);
  let nearestDistance = Math.sin(maxAngle / 2) ** 2;
  let nearest = null;
  for (const record of CITY_DATA) {
    const [, , , cityLatitude, cityLongitude] = record;
    const cityLatitudeRadians = cityLatitude * RADIANS;
    const latitudeSine = Math.sin((cityLatitudeRadians - latitudeRadians) / 2);
    const longitudeSine = Math.sin((cityLongitude * RADIANS - longitudeRadians) / 2);
    const distance = latitudeSine ** 2 + latitudeCosine * Math.cos(cityLatitudeRadians) * longitudeSine ** 2;
    if (distance < nearestDistance || (!nearest && distance === nearestDistance)) {
      nearest = record;
      nearestDistance = distance;
    }
  }

  return nearest ? cityFromRecord(nearest) : null;
}
