import { normalizeAlarmRecords } from "../alarm/records.js";
import { CALENDAR_MODES, isHijriAdjustment } from "../calendar/modes.js";
import { CLOCK_TIME_ZONES } from "../clock/time-zones.js";
import { getLocale } from "../i18n/locales.js";
import { normalizePrayerAdjustments } from "../prayer/adjustments.js";
import { getAdhanRecording } from "../prayer/adhan-recordings.js";
import { getCity } from "../prayer/cities.js";
import { isNightThemeTime } from "./night-theme.js";

export const PREFERENCES_KEY = "eclock.preferences";
const SCHEMA_VERSION = 1;

export { CLOCK_TIME_ZONES };

const THEMES = ["dark", "light", "amber"];
const ANALOG_FACES = ["classic", "instrument", "railway"];
const FONT_SCALES = [90, 100, 115, 130];
const FONT_FAMILIES = ["system", "dubai", "calibri", "arial", "noto-sans-arabic", "noto-naskh-arabic"];
const LEGACY_ADHAN_IDS = new Map([
  ["islamhouse-008", "ali-mulla"],
  ["islamhouse-038", "mishary-alafasy"],
  ["alafasy", "mishary-alafasy"],
]);

const DEFAULTS = Object.freeze({
  locale: getLocale().locale,
  hourCycle: "h23",
  showSeconds: false,
  timeZoneChoice: "device",
  numberingSystem: "auto",
  calendarSystem: "gregory",
  hijriAdjustment: 0,
  firstWeekday: 6,
  showWeekNumbers: false,
  showDuror: false,
  showPrayerTimes: false,
  showPrayerCountdown: false,
  playAdhan: false,
  adhanRecordingId: getAdhanRecording().id,
  prayerCityId: null,
  prayerAdjustments: normalizePrayerAdjustments(),
  clockStyle: "digital",
  analogFace: "classic",
  playClockTick: false,
  showAstronomy: false,
  theme: "dark",
  fontScale: 100,
  fontFamily: "system",
  autoDim: false,
  nightThemeEnabled: false,
  nightThemeMode: "fixed",
  nightThemeStart: "22:00",
  nightThemeEnd: "06:00",
  alarms: Object.freeze([]),
  photoScreensaver: false,
  guidedAccessReminder: false,
});

function normalizeAdhanRecordingId(id) {
  return getAdhanRecording(LEGACY_ADHAN_IDS.get(id) ?? id).id;
}

function normalize(values) {
  return {
    locale: getLocale(values.locale).locale,
    hourCycle: values.hourCycle === "h12" ? "h12" : DEFAULTS.hourCycle,
    showSeconds: values.showSeconds === true,
    timeZoneChoice: CLOCK_TIME_ZONES.includes(values.timeZoneChoice)
      ? values.timeZoneChoice
      : DEFAULTS.timeZoneChoice,
    numberingSystem: ["arab", "latn"].includes(values.numberingSystem)
      ? values.numberingSystem : DEFAULTS.numberingSystem,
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
    showWeekNumbers: values.showWeekNumbers === true,
    showDuror: values.showDuror === true,
    showPrayerTimes: values.showPrayerTimes === true,
    showPrayerCountdown: values.showPrayerCountdown === true,
    playAdhan: values.playAdhan === true,
    adhanRecordingId: normalizeAdhanRecordingId(values.adhanRecordingId),
    prayerCityId: getCity(values.prayerCityId)?.id ?? DEFAULTS.prayerCityId,
    prayerAdjustments: normalizePrayerAdjustments(values.prayerAdjustments),
    clockStyle: values.clockStyle === "analog" ? "analog" : DEFAULTS.clockStyle,
    analogFace: ANALOG_FACES.includes(values.analogFace) ? values.analogFace : DEFAULTS.analogFace,
    playClockTick: values.playClockTick === true,
    showAstronomy: values.showAstronomy === true,
    theme: THEMES.includes(values.theme) ? values.theme : DEFAULTS.theme,
    fontScale: FONT_SCALES.includes(values.fontScale) ? values.fontScale : DEFAULTS.fontScale,
    fontFamily: FONT_FAMILIES.includes(values.fontFamily) ? values.fontFamily : DEFAULTS.fontFamily,
    autoDim: values.autoDim === true,
    nightThemeEnabled: values.nightThemeEnabled === true,
    nightThemeMode: values.nightThemeMode === "solar" ? "solar" : DEFAULTS.nightThemeMode,
    nightThemeStart: isNightThemeTime(values.nightThemeStart) ? values.nightThemeStart : DEFAULTS.nightThemeStart,
    nightThemeEnd: isNightThemeTime(values.nightThemeEnd) ? values.nightThemeEnd : DEFAULTS.nightThemeEnd,
    alarms: normalizeAlarmRecords(values.alarms, values.legacyAlarm),
    photoScreensaver: values.photoScreensaver === true,
    guidedAccessReminder: values.guidedAccessReminder === true,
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
  let resetting = false;
  let preferences = { ...DEFAULTS };
  let available;
  let adhanMigrationPending = false;

  function synchronize() {
    const record = readRecord(storage);
    available = record !== null
      && (record.schemaVersion === undefined || record.schemaVersion === SCHEMA_VERSION);
    const saved = !resetting && available && record.schemaVersion === SCHEMA_VERSION ? record : undefined;
    const savedAdhanId = saved?.calendar?.adhanRecordingId;
    adhanMigrationPending = savedAdhanId !== undefined && savedAdhanId !== normalizeAdhanRecordingId(savedAdhanId);
    preferences = normalize({
      ...saved?.clock,
      locale: saved?.locale,
      calendarSystem: saved?.calendar?.calendarSystem,
      hijriAdjustment: saved?.calendar?.hijriAdjustment,
      firstWeekday: saved?.calendar?.firstWeekday,
      showWeekNumbers: saved?.calendar?.showWeekNumbers,
      showDuror: saved?.calendar?.showDuror,
      showPrayerTimes: saved?.calendar?.showPrayerTimes,
      showPrayerCountdown: saved?.calendar?.showPrayerCountdown,
      playAdhan: saved?.calendar?.playAdhan,
      adhanRecordingId: savedAdhanId,
      prayerCityId: saved?.calendar?.prayerCityId,
      prayerAdjustments: saved?.calendar?.prayerAdjustments,
      clockStyle: saved?.display?.clockStyle,
      analogFace: saved?.display?.analogFace,
      playClockTick: saved?.display?.playClockTick,
      showAstronomy: saved?.display?.showAstronomy,
      theme: saved?.display?.theme,
      fontScale: saved?.display?.fontScale,
      fontFamily: saved?.display?.fontFamily,
      autoDim: saved?.display?.autoDim,
      nightThemeEnabled: saved?.display?.nightThemeEnabled,
      nightThemeMode: saved?.display?.nightThemeMode,
      nightThemeStart: saved?.display?.nightThemeStart,
      nightThemeEnd: saved?.display?.nightThemeEnd,
      alarms: saved?.alarms,
      legacyAlarm: saved?.alarm,
      photoScreensaver: saved?.display?.photoScreensaver,
      guidedAccessReminder: saved?.display?.guidedAccessReminder,
      ...pending,
    });
    return record;
  }

  function persist() {
    const storedRecord = synchronize();
    if (storedRecord === null || (!available && !resetting)) return;
    const record = resetting ? {} : { ...storedRecord };

    try {
      const {
        locale, calendarSystem, hijriAdjustment, firstWeekday, showWeekNumbers, showDuror,
        showPrayerTimes, showPrayerCountdown, playAdhan, adhanRecordingId, prayerCityId, prayerAdjustments,
        clockStyle, analogFace, playClockTick, showAstronomy, theme, fontScale, fontFamily, autoDim,
        nightThemeEnabled, nightThemeMode, nightThemeStart, nightThemeEnd,
        photoScreensaver, guidedAccessReminder, alarms, ...clock
      } = preferences;
      const display = {
        ...record.display, clockStyle, analogFace, playClockTick, showAstronomy, theme, fontScale, fontFamily, autoDim,
        nightThemeEnabled, nightThemeMode, nightThemeStart, nightThemeEnd,
        photoScreensaver, guidedAccessReminder,
      };
      delete display.layout;
      delete display.keepAwake;
      delete record.alarm;
      storage.setItem(PREFERENCES_KEY, JSON.stringify({
        ...record,
        schemaVersion: SCHEMA_VERSION,
        locale: Object.hasOwn(pending, "locale") ? locale : record.locale,
        clock: { ...record.clock, ...clock },
        calendar: {
          ...record.calendar, calendarSystem, hijriAdjustment, firstWeekday, showWeekNumbers, showDuror,
          showPrayerTimes, showPrayerCountdown, playAdhan, adhanRecordingId, prayerCityId, prayerAdjustments,
        },
        display,
        alarms,
      }));
      resetting = false;
      available = true;
      pending = {};
      adhanMigrationPending = false;
    } catch {
      // The current session retains the change until storage becomes writable.
    }
  }

  function sync() {
    const record = synchronize();
    if (!adhanMigrationPending) return;

    try {
      // Migrate only the saved selection, preserving other stored preferences verbatim.
      storage.setItem(PREFERENCES_KEY, JSON.stringify({
        ...record,
        calendar: {
          ...record.calendar,
          adhanRecordingId: normalizeAdhanRecordingId(record.calendar.adhanRecordingId),
        },
      }));
      adhanMigrationPending = false;
    } catch {
      // The normalized selection remains available and a later sync can retry.
    }
  }

  function updateMany(changes) {
    const entries = Object.entries(changes).filter(([name]) => Object.hasOwn(DEFAULTS, name));
    if (!entries.length) return;
    pending = { ...pending, ...Object.fromEntries(entries) };
    persist();
  }

  sync();

  return {
    get preferences() {
      return preferences;
    },
    get unsaved() {
      return !available || adhanMigrationPending || Object.keys(pending).length > 0;
    },
    update(name, value) {
      updateMany({ [name]: value });
    },
    updateMany,
    updatePrayerAdjustment(name, value) {
      if (!Object.hasOwn(DEFAULTS.prayerAdjustments, name)) return;
      synchronize();
      updateMany({ prayerAdjustments: { ...preferences.prayerAdjustments, [name]: value } });
    },
    updateAlarms(edit) {
      synchronize();
      pending.alarms = edit(preferences.alarms);
      persist();
    },
    reset() {
      pending = { ...DEFAULTS };
      resetting = true;
      persist();
    },
    sync,
  };
}
