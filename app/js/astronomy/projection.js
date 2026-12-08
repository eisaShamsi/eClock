import { createClockProjector } from "../clock/format.js";
import { calculateLunarPhase } from "./moon.js";
import { calculateSolarEvents } from "./sun.js";

const MINUTE_MS = 60_000;
const NO_SOLAR_EVENTS = Object.freeze({ sunrise: null, sunset: null });

function deviceTimeZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function createAstronomyProjection({ resolveTimeZone = deviceTimeZone } = {}) {
  const projectClock = createClockProjector({ resolveDeviceZone: resolveTimeZone });
  let display;
  let daily;

  return function projectAstronomy(instantMs, position, preferences) {
    const { locale, clockStyle, numberingSystem, hourCycle, dayPeriods } = preferences;
    const timeZone = position ? position.timeZone ?? resolveTimeZone() : null;
    const minute = Math.floor(instantMs / MINUTE_MS);
    const key = JSON.stringify([minute, timeZone, locale, clockStyle, numberingSystem, hourCycle, dayPeriods]);
    if (display?.key === key && display.position === position) return display.view;

    const clockOptions = { locale, numberingSystem, hourCycle, dayPeriods, showSeconds: false, timeZoneChoice: timeZone };
    let solar = NO_SOLAR_EVENTS;
    if (position && timeZone) {
      const local = projectClock(instantMs, clockOptions);
      if (!local.timeZoneFallback && local.effectiveTimeZone === timeZone) {
        const { year, month, day } = local.gregorianDate;
        const dateKey = `${timeZone}/${year}/${month}/${day}`;
        if (daily?.dateKey !== dateKey || daily.position !== position) {
          daily = { dateKey, position, solar: calculateSolarEvents(local.gregorianDate, { ...position, timeZone }) };
        }
        solar = daily.solar;
      }
    }

    const formatTime = event => {
      if (event === null) return null;
      const rounded = Math.round(event / MINUTE_MS) * MINUTE_MS;
      return projectClock(rounded, clockOptions).timeParts.map(({ value }) => value).join("").trim();
    };
    const view = {
      locale, clockStyle, hasLocation: Boolean(position),
      timeDirection: hourCycle === "h23" ? "ltr" : "auto",
      moon: calculateLunarPhase(instantMs, position),
      sunrise: formatTime(solar.sunrise), sunset: formatTime(solar.sunset),
      sunriseInstantMs: solar.sunrise, sunsetInstantMs: solar.sunset,
    };
    display = { key, position, view };
    return view;
  };
}
