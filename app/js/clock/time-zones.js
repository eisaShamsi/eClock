import { IANA_ZONE_IDENTIFIERS } from "./iana-zones.js";

const SPECIAL_TIME_ZONES = ["device", "UTC"];
const ABU_DHABI_CHOICE = "abu-dhabi";
// IANA represents Abu Dhabi and Dubai with the same UAE time zone.
const UAE_TIME_ZONE = "Asia/Dubai";

function makeTimeZoneChoices(identifiers) {
  const choices = identifiers.flatMap(timeZone => (
    timeZone === UAE_TIME_ZONE ? [timeZone, ABU_DHABI_CHOICE] : [timeZone]
  ));
  return Object.freeze([...SPECIAL_TIME_ZONES, ...choices]);
}

export const CLOCK_TIME_ZONES = makeTimeZoneChoices(IANA_ZONE_IDENTIFIERS);

let selectableTimeZones;

export function timeZoneForChoice(choice) {
  return choice === ABU_DHABI_CHOICE ? UAE_TIME_ZONE : choice;
}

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
    selectableTimeZones = makeTimeZoneChoices(supportedZones);
  }
  return selectableTimeZones;
}
