import { CALENDAR_MODES, isHijriAdjustment } from "../calendar/modes.js";

export const PREFERENCES_KEY = "eclock.preferences";
const SCHEMA_VERSION = 1;

export const CLOCK_TIME_ZONES = Object.freeze([
  "device",
  "Asia/Dubai",
  "UTC",
  "America/New_York",
  "Asia/Kathmandu",
]);

const LAYOUTS = ["balanced", "clock-first", "calendar-first"];
const THEMES = ["dark", "light", "amber"];
const FONT_SCALES = [90, 100, 115, 130];
const FONT_FAMILIES = ["system", "dubai", "calibri", "arial", "noto-sans-arabic", "noto-naskh-arabic"];

const DEFAULTS = Object.freeze({
  hourCycle: "h23",
  showSeconds: false,
  timeZoneChoice: "device",
  numberingSystem: "arab",
  calendarSystem: "gregory",
  hijriAdjustment: 0,
  firstWeekday: 6,
  layout: "balanced",
  theme: "dark",
  fontScale: 100,
  fontFamily: "system",
});

function normalize(values) {
  return {
    hourCycle: values.hourCycle === "h12" ? "h12" : DEFAULTS.hourCycle,
    showSeconds: values.showSeconds === true,
    timeZoneChoice: CLOCK_TIME_ZONES.includes(values.timeZoneChoice)
      ? values.timeZoneChoice
      : DEFAULTS.timeZoneChoice,
    numberingSystem: values.numberingSystem === "latn" ? "latn" : DEFAULTS.numberingSystem,
    calendarSystem: Object.hasOwn(CALENDAR_MODES, values.calendarSystem)
      ? values.calendarSystem
      : DEFAULTS.calendarSystem,
    hijriAdjustment: isHijriAdjustment(values.hijriAdjustment)
      ? values.hijriAdjustment
      : DEFAULTS.hijriAdjustment,
    firstWeekday: Number.isInteger(values.firstWeekday)
      && values.firstWeekday >= 0 && values.firstWeekday <= 6
      ? values.firstWeekday
      : DEFAULTS.firstWeekday,
    layout: LAYOUTS.includes(values.layout) ? values.layout : DEFAULTS.layout,
    theme: THEMES.includes(values.theme) ? values.theme : DEFAULTS.theme,
    fontScale: FONT_SCALES.includes(values.fontScale) ? values.fontScale : DEFAULTS.fontScale,
    fontFamily: FONT_FAMILIES.includes(values.fontFamily) ? values.fontFamily : DEFAULTS.fontFamily,
  };
}

function readRecord(storage) {
  if (!storage) return null;

  let raw;
  try {
    raw = storage.getItem(PREFERENCES_KEY);
  } catch {
    return null;
  }

  try {
    const record = JSON.parse(raw);
    if (record && typeof record === "object" && !Array.isArray(record)) return record;
  } catch {
    // An unreadable record can be replaced by the next successful preference change.
  }
  return {};
}

export function createPreferences(storage) {
  let pending = {};
  let preferences = { ...DEFAULTS };
  let available;

  function synchronize() {
    const record = readRecord(storage);
    available = record !== null
      && (record.schemaVersion === undefined || record.schemaVersion === SCHEMA_VERSION);
    const saved = available && record.schemaVersion === SCHEMA_VERSION ? record : undefined;
    preferences = normalize({
      ...saved?.clock,
      calendarSystem: saved?.calendar?.calendarSystem,
      hijriAdjustment: saved?.calendar?.hijriAdjustment,
      firstWeekday: saved?.calendar?.firstWeekday,
      layout: saved?.display?.layout,
      theme: saved?.display?.theme,
      fontScale: saved?.display?.fontScale,
      fontFamily: saved?.display?.fontFamily,
      ...pending,
    });
    return record;
  }

  synchronize();

  return {
    get preferences() {
      return preferences;
    },
    get unsaved() {
      return !available || Object.keys(pending).length > 0;
    },
    update(name, value) {
      if (!Object.hasOwn(DEFAULTS, name)) return;
      pending[name] = value;
      const record = synchronize();
      if (!available) return;

      try {
        const {
          calendarSystem, hijriAdjustment, firstWeekday, layout, theme, fontScale, fontFamily, ...clock
        } = preferences;
        storage.setItem(PREFERENCES_KEY, JSON.stringify({
          ...record,
          schemaVersion: SCHEMA_VERSION,
          clock: { ...record.clock, ...clock },
          calendar: { ...record.calendar, calendarSystem, hijriAdjustment, firstWeekday },
          display: { ...record.display, layout, theme, fontScale, fontFamily },
        }));
        pending = {};
      } catch {
        // The current session retains the change until storage becomes writable.
      }
    },
    sync() {
      synchronize();
    },
  };
}
