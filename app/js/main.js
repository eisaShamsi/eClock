import { astronomyMessagesFor } from "../locales/astronomy.js";
import { prayerMessagesFor } from "../locales/prayer.js";
import { createAstronomyProjection } from "./astronomy/projection.js";
import { CALENDAR_MODES } from "./calendar/modes.js";
import { createCalendarState } from "./calendar/state.js";
import { createClockController } from "./clock/controller.js";
import { createCivilDateFormatter, createClockProjector } from "./clock/format.js";
import { createQuartzTick } from "./clock/quartz-tick.js";
import { getSelectableTimeZones } from "./clock/time-zones.js";
import { getLocale, resolveNumberingSystem } from "./i18n/locales.js";
import { convertDigits } from "./i18n/numerals.js";
import { createDeviceLocation } from "./location/device-location.js";
import { registerOfflineSupport } from "./offline.js";
import { createPlatform } from "./platform.js";
import { createAdhanAudio } from "./prayer/adhan-audio.js";
import { createAdhanFileStore, purgeLegacyAdhanFiles } from "./prayer/adhan-file-store.js";
import { createAdhanTiming } from "./prayer/adhan-timing.js";
import { createBundledAdhanSchedule } from "./prayer/bundled-adhan-schedule.js";
import { findNearestCity, getCity, getCityName, searchCities } from "./prayer/cities.js";
import { projectNextPrayerCountdown } from "./prayer/next-prayer-countdown.js";
import { createPrayerSchedule } from "./prayer/schedule.js";
import { DISPLAY_PRESETS } from "./settings/display-presets.js";
import { createNightThemeSchedule } from "./settings/night-theme.js";
import {
  PREFERENCES_KEY,
  createPreferences,
} from "./settings/preferences.js";
import { createAlarmController } from "./ui/alarm-controller.js";
import { createAnalogAstronomyFit } from "./ui/analog-astronomy-fit.js";
import { createAnalogClockView } from "./ui/analog-clock-view.js";
import { createAppLockView } from "./ui/app-lock-view.js";
import { createApplicationView } from "./ui/application-view.js";
import { createAstronomyView } from "./ui/astronomy-view.js";
import { createCalendarSettings } from "./ui/calendar-settings.js";
import { createCalendarView, formatHijriDate, formatSecondaryCalendarDate } from "./ui/calendar-view.js";
import { createClockDateFit } from "./ui/clock-date-fit.js";
import { createClockView } from "./ui/clock-view.js";
import { createDisplayView } from "./ui/display-view.js";
import { createDisplaySettings } from "./ui/display-settings.js";
import { createDurorPage } from "./ui/duror-page.js";
import { enableHeaderControls } from "./ui/header-controls.js";
import { createLanguageView } from "./ui/language-view.js";
import { createPhotoScreensaver } from "./ui/photo-screensaver.js";
import { createPrayerCountdownView } from "./ui/prayer-countdown-view.js";
import { createPrayerAdjustmentsView } from "./ui/prayer-adjustments-view.js";
import { createPrayerView } from "./ui/prayer-view.js";
import { createRoomDimming } from "./ui/room-dimming.js";
import { createTimeZoneSelect } from "./ui/time-zone-view.js";

function browserStorage(name) {
  try {
    return window[name];
  } catch {
    return null;
  }
}

const localStorage = browserStorage("localStorage");
const settings = createPreferences(localStorage);
const platform = createPlatform(window);
const alarm = createAlarmController(document, window, platform, localStorage, updateAlarmRecords);
const quartzTick = createQuartzTick({
  playNative: platform.clockTick,
  AudioContext: window.AudioContext ?? window.webkitAudioContext,
});
const dashboard = document.getElementById("display");
const alarmEditor = document.getElementById("alarm-dialog");
const photoScreensaver = createPhotoScreensaver(document, window);
const appLock = createAppLockView(document, platform);
if (platform.native) {
  document.documentElement.dataset.platform = "ipad";
  document.getElementById("ipad-display-settings").hidden = false;
  enableHeaderControls(document, window);
  const landscape = window.matchMedia("(orientation: landscape)");
  const updateOrientation = () => {
    document.documentElement.dataset.ipadOrientation = window.eClockViewportOrientation
      ?? (landscape.matches ? "landscape" : "portrait");
  };
  landscape.addEventListener("change", updateOrientation);
  window.addEventListener("eclockviewportorientation", updateOrientation);
  updateOrientation();
}
const applyDisplayPreferences = createDisplayView(document);
const displaySettings = createDisplaySettings(document);
const isScheduledNight = createNightThemeSchedule();
let darkBySchedule = false;
let darkByRoom = false;
const applyRoomDimming = createRoomDimming(document.documentElement, window, platform, (useDarkTheme) => {
  darkByRoom = useDarkTheme;
  applyDisplayPreferences(settings.preferences, darkBySchedule || darkByRoom);
});
const form = document.getElementById("clock-settings");
const settingsStatus = document.getElementById("settings-status");
const hourCycleSelect = form.elements.namedItem("hourCycle");
const timeZoneSelect = form.elements.namedItem("timeZoneChoice");
const firstWeekdaySelect = form.elements.namedItem("firstWeekday");
const prayerTimesOption = form.elements.namedItem("showPrayerTimes");
const prayerCountdownOption = form.elements.namedItem("showPrayerCountdown");
const astronomyOption = form.elements.namedItem("showAstronomy");
const astronomySettingLabel = document.getElementById("astronomy-setting-label");
const locationSettingsHeading = document.getElementById("location-settings-heading");
const locationNote = document.getElementById("prayer-location-note");
const adhanAudioButton = document.getElementById("adhan-enable-audio");
const fontScaleSelect = form.elements.namedItem("fontScale");
const primaryCalendarSelect = form.elements.namedItem("primaryCalendar");
const secondaryCalendarSelect = form.elements.namedItem("secondaryCalendar");
const calendarSettings = createCalendarSettings(
  primaryCalendarSelect, secondaryCalendarSelect, document.getElementById("calendar-status"),
);
const adjustmentValue = document.getElementById("hijri-adjustment-value");
const adjustmentMinus = document.getElementById("hijri-adjustment-minus");
const adjustmentPlus = document.getElementById("hijri-adjustment-plus");
const adjustmentReset = document.getElementById("hijri-adjustment-reset");
const applyLanguage = createLanguageView(document, form.elements.namedItem("locale"), firstWeekdaySelect);
const applicationView = createApplicationView(document, platform);
const durorPage = createDurorPage(document, platform.geolocation, () => controller.refresh());
const renderAstronomy = createAstronomyView(document);
const renderPrayerCountdown = createPrayerCountdownView(document);
createAnalogAstronomyFit(document);
const projectAstronomy = createAstronomyProjection();
const fitClockDates = createClockDateFit(document);
let messages;
let selectTimeZone;
let renderCalendar;
let renderClock;
let analogClock;
let prayerCity = null;
let countryNames;
let previousPrayerPosition;
let nearbyPrayerCity;
let adhanEntryMinute = null;
let checkingLocationPermission = false;

const renderPrayer = createPrayerView(document, {
  searchCities,
  cityLabel(city) {
    const name = getCityName(city, messages.locale);
    const country = countryNames?.of(city.countryCode) ?? city.countryCode;
    return `${name} · ${country}`;
  },
  onSelectCity(city) {
    deviceLocation.clear();
    updatePreference("prayerCityId", city.id);
  },
  onAdhanFile(kind, file) {
    adhanAudio.setFile(kind, file);
  },
  onAdhanPreview(name) {
    if (!bundledAdhan?.playing) adhanAudio.play(name, { preview: true });
    controller.refresh();
  },
});
const deviceLocation = createDeviceLocation(platform.geolocation, () => {
  if (deviceLocation.state.position && prayerCity) updatePreference("prayerCityId", null);
  else {
    const preferences = settings.preferences;
    displaySettings.render(preferences, locationLabel(preferences.locale));
    controller.refresh();
  }
});
deviceLocation.setEnabled(true);
const projectPrayer = createPrayerSchedule();
const prayerAdjustmentsView = createPrayerAdjustmentsView(document, {
  onAdjust(name, value) {
    settings.updatePrayerAdjustment(name, value);
    synchronizeControls();
    controller.refresh();
  },
  onReset() { updatePreference("prayerAdjustments", {}); },
});
const isAdhanDue = createAdhanTiming();
const adhanStorage = browserStorage("indexedDB");
void purgeLegacyAdhanFiles(adhanStorage);
const adhanAudio = createAdhanAudio({
  AudioContext: window.AudioContext ?? window.webkitAudioContext,
  fileStore: createAdhanFileStore(adhanStorage),
  nativePlayback: platform.adhan,
  eventTarget: window,
  onChange: () => controller.refresh(),
});
const bundledAdhan = platform.adhan && platform.bundledAdhanScheduler
  ? createBundledAdhanSchedule(platform.adhan, window, () => controller.refresh()) : null;

function effectivePreferences() {
  const { numberingSystem, ...preferences } = settings.preferences;
  return {
    ...preferences,
    numberingSystem: resolveNumberingSystem(numberingSystem, messages),
    dayPeriods: messages.dayPeriods,
  };
}

function hasAudibleQuartz({ clockStyle, playClockTick }) {
  return clockStyle === "analog" && playClockTick;
}

function activateQuartz(event) {
  if (event.isTrusted && hasAudibleQuartz(settings.preferences)) void quartzTick.activate();
}

function synchronizeControls(requestAlarmPermission = false) {
  const locale = getLocale(settings.preferences.locale);
  if (messages !== locale) {
    messages = locale;
    applyLanguage(messages);
    applicationView.applyLanguage(messages.locale);
    appLock.applyLanguage(messages.locale);
    const astronomyMessages = astronomyMessagesFor(messages.locale);
    astronomySettingLabel.textContent = astronomyMessages.settingLabel;
    locationSettingsHeading.textContent = astronomyMessages.location;
    locationNote.textContent = astronomyMessages.locationNote;
    selectTimeZone = createTimeZoneSelect(timeZoneSelect, getSelectableTimeZones(), messages);
    renderCalendar = createCalendarView(document, messages);
    renderClock = createClockView(document, messages);
    countryNames = typeof Intl.DisplayNames === "function"
      ? new Intl.DisplayNames(messages.locale, { type: "region" }) : null;
  }

  const resolvedPreferences = effectivePreferences();
  prayerAdjustmentsView.synchronize(resolvedPreferences.locale, resolvedPreferences.prayerAdjustments);
  const {
    hourCycle, numberingSystem, showSeconds, timeZoneChoice, calendarSystem, firstWeekday,
    theme, fontScale, fontFamily, autoDim, hijriAdjustment, showWeekNumbers,
    showAstronomy, showPrayerTimes, showPrayerCountdown, playAdhan, adhanRecordingId, prayerCityId,
  } = resolvedPreferences;
  astronomyOption.checked = showAstronomy;
  prayerTimesOption.checked = showPrayerTimes;
  prayerCountdownOption.checked = showPrayerCountdown;
  if (!showPrayerTimes || !playAdhan) {
    adhanAudio.stop();
    bundledAdhan?.update([]);
  }
  adhanAudio.select(adhanRecordingId);
  const nextPrayerCity = getCity(prayerCityId);
  if (nextPrayerCity && nextPrayerCity !== prayerCity) deviceLocation.clear();
  prayerCity = nextPrayerCity;
  displaySettings.render(resolvedPreferences, locationLabel(resolvedPreferences.locale));
  hourCycleSelect.value = hourCycle;
  for (const option of hourCycleSelect.options) {
    const label = messages.hourFormats[numberingSystem][option.value];
    if (option.textContent !== label) option.textContent = label;
  }
  form.elements.namedItem("numberingSystem").value = settings.preferences.numberingSystem;
  form.elements.namedItem("showSeconds").checked = showSeconds;
  selectTimeZone(timeZoneChoice);
  calendarSettings.synchronize(calendarSystem, messages);
  firstWeekdaySelect.value = String(firstWeekday);
  form.elements.namedItem("showWeekNumbers").checked = showWeekNumbers;
  const adjustmentText = convertDigits(
    hijriAdjustment < 0 ? "−1" : (hijriAdjustment > 0 ? "+1" : "0"),
    numberingSystem,
  );
  if (adjustmentValue.value !== adjustmentText) adjustmentValue.value = adjustmentText;
  adjustmentMinus.disabled = hijriAdjustment === -1;
  adjustmentPlus.disabled = hijriAdjustment === 1;
  adjustmentReset.disabled = hijriAdjustment === 0;
  form.elements.namedItem("theme").value = theme;
  form.elements.namedItem("fontFamily").value = fontFamily;
  form.elements.namedItem("autoDim").checked = autoDim;
  fontScaleSelect.value = String(fontScale);
  const percent = new Intl.NumberFormat(messages.locale, { style: "percent", numberingSystem });
  for (const option of fontScaleSelect.options) {
    const label = convertDigits(percent.format(Number(option.value) / 100), numberingSystem);
    if (option.textContent !== label) option.textContent = label;
  }
  darkByRoom = applyRoomDimming(autoDim);
  applyDisplayPreferences(settings.preferences, darkBySchedule || darkByRoom);
  applicationView.setGuidedAccessReminder(settings.preferences.guidedAccessReminder);
  photoScreensaver.applySettings(settings.preferences);
  durorPage.applySettings(settings.preferences);
  alarm.applySettings(resolvedPreferences, requestAlarmPermission);

  const status = settings.unsaved ? messages.saveUnavailable : "";
  if (settingsStatus.textContent !== status) settingsStatus.textContent = status;
}

function locationLabel(locale) {
  const { position } = deviceLocation.state;
  if (position !== previousPrayerPosition) {
    previousPrayerPosition = position;
    nearbyPrayerCity = position ? findNearestCity(position.latitude, position.longitude) : null;
  }
  if (prayerCity) return getCityName(prayerCity, locale);
  if (!position) return null;
  const messages = prayerMessagesFor(locale);
  return nearbyPrayerCity
    ? messages.nearbyCity.replace("{city}", getCityName(nearbyPrayerCity, locale))
    : messages.unknownCity;
}

function renderPrayerTimes(instantMs, preferences, selectedDate) {
  const { status, position } = deviceLocation.state;
  const location = prayerCity ?? position;
  const { showPrayerTimes: enabled, showPrayerCountdown, playAdhan } = preferences;
  const liveSchedule = projectPrayer(instantMs, location, preferences);
  const tableSchedule = enabled && selectedDate
    ? projectPrayer(instantMs, location, preferences, selectedDate) : liveSchedule;
  prayerAdjustmentsView.setMethod(liveSchedule.method ?? null);
  const times = enabled ? tableSchedule.times : null;
  const liveActive = enabled ? liveSchedule.active : null;
  const countdown = showPrayerCountdown ? projectNextPrayerCountdown(instantMs, liveSchedule.adhanEvents) : null;
  const prayerMessages = prayerMessagesFor(preferences.locale);
  const adhanEnabled = enabled && playAdhan;
  if (bundledAdhan) {
    adhanAudio.prepareSchedule(adhanEnabled && liveSchedule.adhanEvents.length > 0);
    const calls = adhanEnabled ? liveSchedule.adhanEvents.flatMap(({ name, instantMs }) => {
      const recording = adhanAudio.scheduledRecording(name);
      return recording ? [{ instantMs, recording }] : [];
    }) : [];
    bundledAdhan.update(calls);
  } else if (liveActive) {
    const { name, instantMs: startsAt } = liveActive;
    const deadline = startsAt + 1_000;
    const now = Date.now();
    const enteredThisMinute = platform.adhan && adhanEntryMinute === Math.floor(now / 60_000);
    const canPlay = adhanEnabled && now < deadline && !enteredThisMinute && !document.hidden && adhanAudio.canPlay(name);
    if (isAdhanDue(liveActive, now, canPlay)) adhanAudio.play(name, { startsAt, deadline });
  }
  const cityName = locationLabel(preferences.locale) ?? "";
  const settled = status === "idle" || status === "ready";
  const audioStatus = bundledAdhan?.failed ? "adhanUnavailable" : adhanAudio.status;
  const scheduleStatus = !location ? "adhanLocationRequired"
    : !liveSchedule.adhanEvents.length ? "calculationUnavailable" : audioStatus;
  let locationStatus = status;
  if (settled && location) {
    locationStatus = (enabled && !times) || (showPrayerCountdown && !countdown) ? "calculationUnavailable" : "ready";
  } else if (settled && showPrayerCountdown) {
    locationStatus = "nextPrayerCountdownLocationRequired";
  }
  renderPrayer({
    enabled, cityName, times, selectedCity: prayerCity,
    status: locationStatus,
    playAdhan, adhanStatus: adhanEnabled ? scheduleStatus : null,
    activePrayer: enabled ? tableSchedule.active?.name : null, adhanRecordingId: preferences.adhanRecordingId,
    adhanPlaying: adhanAudio.playing || bundledAdhan?.playing,
    adhanPreview: adhanAudio.preview,
    adhanFiles: adhanAudio.files, adhanFileFailed: adhanAudio.fileFailed,
    messages: prayerMessages,
    timeDirection: preferences.hourCycle === "h23" ? "ltr" : "auto",
  });
  return { countdown, prayerEvents: liveSchedule.prayerEvents };
}

const calendar = createCalendarState();
const formatCivilDate = createCivilDateFormatter();
const projectClock = createClockProjector();
const controller = createClockController({
  nowMs: Date.now,
  setTimer: (callback, delay) => window.setTimeout(callback, delay),
  clearTimer: (timer) => window.clearTimeout(timer),
  readPreferences() {
    const preferences = effectivePreferences();
    if (preferences.clockStyle === "analog") preferences.showSeconds = true;
    return preferences;
  },
  projectClock,
  render(snapshot) {
    const preferences = effectivePreferences();
    const location = prayerCity ?? deviceLocation.state.position;
    const scheduledDark = isScheduledNight(snapshot.instantMs, snapshot.effectiveTimeZone, location, preferences);
    if (scheduledDark !== darkBySchedule) {
      darkBySchedule = scheduledDark;
      applyDisplayPreferences(settings.preferences, darkBySchedule || darkByRoom);
    }
    preferences.calendarSystem = calendarSettings.displayMode(preferences.calendarSystem);
    const {
      calendarSystem, firstWeekday, numberingSystem, hourCycle, hijriAdjustment,
      clockStyle, showSeconds, showAstronomy,
    } = preferences;
    const { primary, secondary } = CALENDAR_MODES[calendarSystem];
    const { gregorianDate } = snapshot;
    calendar.setToday(gregorianDate);
    calendar.setCalendar(calendarSystem, hijriAdjustment);
    const selectedDate = calendar.selectedDate;
    const { countdown, prayerEvents } = renderPrayerTimes(snapshot.instantMs, preferences, selectedDate);
    const displayDate = selectedDate ?? gregorianDate;
    const gregorianText = selectedDate ? formatCivilDate(selectedDate, preferences) : snapshot;
    const { dateOnlyText } = gregorianText;
    let secondaryDateText = null;
    if (secondary === "hijri") {
      secondaryDateText = formatHijriDate(displayDate, numberingSystem, messages, hijriAdjustment, {
        includeWeekday: false,
      });
    } else if (secondary === "gregory") {
      secondaryDateText = dateOnlyText;
    } else if (secondary) {
      secondaryDateText = formatSecondaryCalendarDate(displayDate, secondary, numberingSystem, messages);
    }
    const showSharedWeekday = Boolean(secondaryDateText);
    const dateText = primary === "hijri"
      ? formatHijriDate(displayDate, numberingSystem, messages, hijriAdjustment, { includeWeekday: !showSharedWeekday })
      : (showSharedWeekday ? dateOnlyText : gregorianText.dateText);
    const weekdayText = showSharedWeekday ? gregorianText.weekdayText : null;
    renderClock({ ...snapshot, displayDate, weekdayText, dateText, secondaryDateText }, hourCycle);
    if (clockStyle === "analog") {
      analogClock ??= createAnalogClockView(document, numberingSystem);
      analogClock.setNumberingSystem(numberingSystem);
      analogClock.render(snapshot);
    }
    renderAstronomy(showAstronomy ? projectAstronomy(snapshot.instantMs, location, preferences) : null);
    renderPrayerCountdown(countdown, preferences);
    renderCalendar(calendar.getView(firstWeekday), preferences, calendar.selectedOrdinal);
    durorPage.render(gregorianDate, preferences, messages);
    alarm.tick(snapshot, prayerEvents);
    fitClockDates();
    const photoClock = preferences.photoScreensaver && clockStyle === "analog" && !showSeconds ? {
      instantMs: snapshot.instantMs,
      get timeParts() {
        return projectClock(snapshot.instantMs, preferences).timeParts;
      },
    } : snapshot;
    photoScreensaver.render(photoClock, hourCycle);
    quartzTick.sample(snapshot.instantMs, hasAudibleQuartz(preferences) && !document.hidden
      && !dashboard.hidden && !dashboard.inert && !alarmEditor.open && !alarm.ringing
      && !adhanAudio.playing && !bundledAdhan?.playing);
  },
});

function updatePreference(name, value) {
  settings.update(name, value);
  synchronizeControls();
  controller.refresh();
  if (["showAstronomy", "showPrayerTimes", "showPrayerCountdown", "nightThemeEnabled", "nightThemeMode"].includes(name)) {
    restoreDeviceLocation();
  }
}

function updateAlarmRecords(edit, requestAlarmPermission = false) {
  settings.updateAlarms(edit);
  synchronizeControls(requestAlarmPermission);
  controller.refresh();
  if (alarm.hasPrayerAlarms) restoreDeviceLocation();
}

form.addEventListener("submit", (event) => event.preventDefault());
document.getElementById("apply-display-preset").addEventListener("click", () => {
  const preset = displaySettings.selectedPreset;
  if (!Object.hasOwn(DISPLAY_PRESETS, preset)) return;
  settings.updateMany(DISPLAY_PRESETS[preset]);
  synchronizeControls();
  controller.refresh();
  displaySettings.announceApplied();
  if (preset === "calendar") restoreDeviceLocation();
});
form.addEventListener("change", (event) => {
  const { target } = event;
  if (!target.name || target.name === "displayPreset") return;
  if (target === primaryCalendarSelect || target === secondaryCalendarSelect) {
    updatePreference("calendarSystem", calendarSettings.getSelection());
    return;
  }
  const numericPreference = target.name === "firstWeekday" || target.name === "fontScale";
  const value = target.type === "checkbox" ? target.checked
    : numericPreference ? Number(target.value) : target.value;
  updatePreference(target.name, value);
  if (target.name === "playClockTick" || target.name === "clockStyle") activateQuartz(event);
  if (target.name === "playAdhan" && value && settings.preferences.showPrayerTimes && event.isTrusted) {
    adhanAudio.activate();
  }
});

window.addEventListener("pointerdown", activateQuartz);
window.addEventListener("keydown", activateQuartz);

document.getElementById("prayer-refresh-location").addEventListener("click", deviceLocation.request);
adhanAudioButton.addEventListener("click", (event) => {
  if (event.isTrusted && settings.preferences.showPrayerTimes && settings.preferences.playAdhan) adhanAudio.activate();
});
document.getElementById("adhan-stop").addEventListener("click", () => {
  adhanAudio.stop();
  bundledAdhan?.stop();
  controller.refresh();
});
document.getElementById("app-reset").addEventListener("click", () => {
  settings.reset();
  deviceLocation.clear();
  calendar.returnToToday();
  synchronizeControls();
  controller.refresh();
});

adjustmentMinus.addEventListener("click", () => (
  updatePreference("hijriAdjustment", Math.max(-1, settings.preferences.hijriAdjustment - 1))
));
adjustmentPlus.addEventListener("click", () => (
  updatePreference("hijriAdjustment", Math.min(1, settings.preferences.hijriAdjustment + 1))
));
adjustmentReset.addEventListener("click", () => updatePreference("hijriAdjustment", 0));

for (const button of document.querySelectorAll("[data-calendar-step]")) {
  button.addEventListener("click", () => {
    if (calendar.navigate(Number(button.dataset.calendarStep))) controller.refresh();
  });
}
document.getElementById("calendar-days").addEventListener("click", (event) => {
  const day = event.target.closest("[data-calendar-ordinal]");
  if (day && calendar.selectDay(Number(day.dataset.calendarOrdinal))) controller.refresh();
});
document.getElementById("calendar-today").addEventListener("click", () => {
  calendar.returnToToday();
  controller.refresh();
});

window.addEventListener("storage", ({ key }) => {
  if (key !== PREFERENCES_KEY && key !== null) return;
  settings.sync();
  synchronizeControls();
  controller.refresh();
  restoreDeviceLocation();
});

function updateVisibility() {
  if (document.hidden) {
    adhanEntryMinute = null;
    controller.pause();
    quartzTick.reset();
    adhanAudio.stop();
    alarm.suspend();
    photoScreensaver.suspend();
  } else {
    // A foreground clock plays upcoming prayers. Reopening it mid-call does not replay a missed one.
    adhanEntryMinute ??= Math.floor(Date.now() / 60_000);
    alarm.resume();
    controller.resume();
    photoScreensaver.resume();
    restoreDeviceLocation();
  }
}

document.addEventListener("visibilitychange", updateVisibility);
window.addEventListener("pageshow", updateVisibility);
window.addEventListener("pagehide", () => {
  adhanEntryMinute = null;
  controller.pause();
  quartzTick.reset();
  adhanAudio.stop();
  alarm.suspend();
  photoScreensaver.suspend();
});
window.addEventListener("focus", () => {
  if (!document.hidden) controller.refresh();
});
window.addEventListener("eclockforegroundactive", () => {
  if (!document.hidden) controller.refresh();
  restoreDeviceLocation();
});

synchronizeControls();
updateVisibility();

async function restoreDeviceLocation() {
  const needsLocation = () => {
    const { showAstronomy, showPrayerTimes, showPrayerCountdown, nightThemeEnabled, nightThemeMode } = settings.preferences;
    const solarSchedule = nightThemeEnabled && nightThemeMode === "solar";
    return (showAstronomy || showPrayerTimes || showPrayerCountdown || solarSchedule || alarm.hasPrayerAlarms)
      && !document.hidden && !prayerCity
      && !["locating", "ready"].includes(deviceLocation.state.status);
  };
  if (checkingLocationPermission || !needsLocation()) return;
  checkingLocationPermission = true;
  try {
    const permission = await platform.locationPermission();
    if (permission === "granted" && needsLocation()) {
      deviceLocation.request({ allowPrompt: false });
    }
  } catch {
    // Browsers without a permission query can still use the location button.
  } finally {
    checkingLocationPermission = false;
  }
}

if (!platform.native) registerOfflineSupport();
