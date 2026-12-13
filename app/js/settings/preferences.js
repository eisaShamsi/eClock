import { normalizeAlarmRecords } from "../alarm/records.js";
import { CALENDAR_MODES, isHijriAdjustment } from "../calendar/modes.js";
import { CLOCK_TIME_ZONES } from "../clock/time-zones.js";
import { getLocale } from "../i18n/locales.js";
import { getAdhanRecording } from "../prayer/adhan-recordings.js";
import { getCity } from "../prayer/cities.js";

export const PREFERENCES_KEY = "eclock.preferences";
const SCHEMA_VERSION = 1;

export { CLOCK_TIME_ZONES };

const THEMES = ["dark", "light", "amber"];
const ANALOG_FACES = ["classic", "instrument", "railway"];
const FONT_SCALES = [90, 100, 115, 130];
const FONT_FAMILIES = ["system", "dubai", "calibri", "arial", "noto-sans-arabic", "noto-naskh-arabic"];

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
  clockStyle: "digital",
  analogFace: "classic",
  playClockTick: false,
  showAstronomy: false,
  theme: "dark",
  fontScale: 100,
  fontFamily: "system",
  autoDim: false,
  alarms: Object.freeze([]),
  photoScreensaver: false,
  guidedAccessReminder: false,
});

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
    adhanRecordingId: getAdhanRecording(values.adhanRecordingId).id,
    prayerCityId: getCity(values.prayerCityId)?.id ?? DEFAULTS.prayerCityId,
    clockStyle: values.clockStyle === "analog" ? "analog" : DEFAULTS.clockStyle,
    analogFace: ANALOG_FACES.includes(values.analogFace) ? values.analogFace : DEFAULTS.analogFace,
    playClockTick: values.playClockTick === true,
    showAstronomy: values.showAstronomy === true,
    theme: THEMES.includes(values.theme) ? values.theme : DEFAULTS.theme,
    fontScale: FONT_SCALES.includes(values.fontScale) ? values.fontScale : DEFAULTS.fontScale,
    fontFamily: FONT_FAMILIES.includes(values.fontFamily) ? values.fontFamily : DEFAULTS.fontFamily,
    autoDim: values.autoDim === true,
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

  function synchronize() {
    const record = readRecord(storage);
    available = record !== null
      && (record.schemaVersion === undefined || record.schemaVersion === SCHEMA_VERSION);
    const saved = !resetting && available && record.schemaVersion === SCHEMA_VERSION ? record : undefined;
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
      adhanRecordingId: saved?.calendar?.adhanRecordingId,
      prayerCityId: saved?.calendar?.prayerCityId,
      clockStyle: saved?.display?.clockStyle,
      analogFace: saved?.display?.analogFace,
      playClockTick: saved?.display?.playClockTick,
      showAstronomy: saved?.display?.showAstronomy,
      theme: saved?.display?.theme,
      fontScale: saved?.display?.fontScale,
      fontFamily: saved?.display?.fontFamily,
      autoDim: saved?.display?.autoDim,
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
        showPrayerTimes, showPrayerCountdown, playAdhan, adhanRecordingId, prayerCityId,
        clockStyle, analogFace, playClockTick, showAstronomy, theme, fontScale, fontFamily, autoDim,
        photoScreensaver, guidedAccessReminder, alarms, ...clock
      } = preferences;
      const display = {
        ...record.display, clockStyle, analogFace, playClockTick, showAstronomy, theme, fontScale, fontFamily, autoDim,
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
          showPrayerTimes, showPrayerCountdown, playAdhan, adhanRecordingId, prayerCityId,
        },
        display,
        alarms,
      }));
      resetting = false;
      available = true;
      pending = {};
    } catch {
      // The current session retains the change until storage becomes writable.
    }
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
      persist();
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
    sync() {
      synchronize();
    },
  };
}
