import { IANA_ZONE_IDENTIFIERS } from "./iana-zones.js";

const SPECIAL_TIME_ZONES = ["device", "UTC"];

export const CLOCK_TIME_ZONES = Object.freeze([...SPECIAL_TIME_ZONES, ...IANA_ZONE_IDENTIFIERS]);

let selectableTimeZones;

function supportsTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export function getSelectableTimeZones() {
  if (!selectableTimeZones) {
    const supportedZones = IANA_ZONE_IDENTIFIERS.filter(supportsTimeZone);
    selectableTimeZones = Object.freeze([...SPECIAL_TIME_ZONES, ...supportedZones]);
  }
  return selectableTimeZones;
}
