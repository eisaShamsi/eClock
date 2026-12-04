import { prayerMessagesFor } from "../locales/prayer.js";
import { CALENDAR_MODES } from "./calendar/modes.js";
import { createCalendarState } from "./calendar/state.js";
import { createClockController } from "./clock/controller.js";
import { createClockProjector } from "./clock/format.js";
import { getSelectableTimeZones } from "./clock/time-zones.js";
import { getLocale, resolveNumberingSystem } from "./i18n/locales.js";
import { convertDigits } from "./i18n/numerals.js";
import { createPrayerLocation } from "./prayer/location.js";
import { createPrayerSchedule } from "./prayer/schedule.js";
import {
  PREFERENCES_KEY,
  createPreferences,
} from "./settings/preferences.js";
import { createCalendarSettings } from "./ui/calendar-settings.js";
import { createCalendarView, formatHijriDate, formatSecondaryCalendarDate } from "./ui/calendar-view.js";
import { createClockView } from "./ui/clock-view.js";
import { createDisplayView } from "./ui/display-view.js";
import { createLanguageView } from "./ui/language-view.js";
import { createPrayerView } from "./ui/prayer-view.js";
import { createTimeZoneSelect } from "./ui/time-zone-view.js";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const settings = createPreferences(browserStorage());
const form = document.getElementById("clock-settings");
const settingsStatus = document.getElementById("settings-status");
const hourCycleSelect = form.elements.namedItem("hourCycle");
const timeZoneSelect = form.elements.namedItem("timeZoneChoice");
const firstWeekdaySelect = form.elements.namedItem("firstWeekday");
const prayerTimesOption = form.elements.namedItem("showPrayerTimes");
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
const applyDisplayPreferences = createDisplayView(document);
const applyLanguage = createLanguageView(document, form.elements.namedItem("locale"), firstWeekdaySelect);
const renderPrayer = createPrayerView(document);
const prayerLocation = createPrayerLocation(navigator.geolocation, () => controller.refresh());
const projectPrayer = createPrayerSchedule();
let messages;
let selectTimeZone;
let renderCalendar;
let renderClock;

function effectivePreferences() {
  const { numberingSystem, ...preferences } = settings.preferences;
  return {
    ...preferences,
    numberingSystem: resolveNumberingSystem(numberingSystem, messages),
    dayPeriods: messages.dayPeriods,
  };
}

function synchronizeControls() {
  const locale = getLocale(settings.preferences.locale);
  if (messages !== locale) {
    messages = locale;
    applyLanguage(messages);
    selectTimeZone = createTimeZoneSelect(timeZoneSelect, getSelectableTimeZones(), messages);
    renderCalendar = createCalendarView(document, messages);
    renderClock = createClockView(document, messages);
  }

  const {
    hourCycle, numberingSystem, showSeconds, timeZoneChoice, calendarSystem, firstWeekday,
    layout, theme, fontScale, fontFamily, hijriAdjustment, showWeekNumbers, showPrayerTimes,
  } = effectivePreferences();
  prayerTimesOption.checked = showPrayerTimes;
  prayerLocation.setEnabled(showPrayerTimes);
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
  form.elements.namedItem("layout").value = layout;
  form.elements.namedItem("theme").value = theme;
  form.elements.namedItem("fontFamily").value = fontFamily;
  fontScaleSelect.value = String(fontScale);
  const percent = new Intl.NumberFormat(messages.locale, { style: "percent", numberingSystem });
  for (const option of fontScaleSelect.options) {
    const label = convertDigits(percent.format(Number(option.value) / 100), numberingSystem);
    if (option.textContent !== label) option.textContent = label;
  }
  applyDisplayPreferences(settings.preferences);

  const status = settings.unsaved ? messages.saveUnavailable : "";
  if (settingsStatus.textContent !== status) settingsStatus.textContent = status;
}

const calendar = createCalendarState();
const controller = createClockController({
  nowMs: Date.now,
  setTimer: (callback, delay) => window.setTimeout(callback, delay),
  clearTimer: (timer) => window.clearTimeout(timer),
  readPreferences: effectivePreferences,
  projectClock: createClockProjector(),
  render(snapshot) {
    const preferences = effectivePreferences();
    preferences.calendarSystem = calendarSettings.displayMode(preferences.calendarSystem);
    const {
      calendarSystem, firstWeekday, numberingSystem, timeZoneChoice, hourCycle, hijriAdjustment,
    } = preferences;
    const { primary, secondary } = CALENDAR_MODES[calendarSystem];
    const { gregorianDate, dateOnlyText } = snapshot;
    calendar.setToday(gregorianDate);
    calendar.setCalendar(calendarSystem, hijriAdjustment);
    let secondaryDateText = null;
    if (secondary === "hijri") {
      secondaryDateText = formatHijriDate(gregorianDate, numberingSystem, messages, hijriAdjustment, {
        includeWeekday: false,
      });
    } else if (secondary === "gregory") {
      secondaryDateText = dateOnlyText;
    } else if (secondary) {
      secondaryDateText = formatSecondaryCalendarDate(gregorianDate, secondary, numberingSystem, messages);
    }
    const showSharedWeekday = Boolean(secondaryDateText);
    const dateText = primary === "hijri"
      ? formatHijriDate(gregorianDate, numberingSystem, messages, hijriAdjustment, { includeWeekday: !showSharedWeekday })
      : (showSharedWeekday ? dateOnlyText : snapshot.dateText);
    const weekdayText = showSharedWeekday ? snapshot.weekdayText : null;
    renderClock({ ...snapshot, weekdayText, dateText, secondaryDateText }, timeZoneChoice, hourCycle);
    renderCalendar(calendar.getView(firstWeekday), preferences);
    const { enabled, status, position } = prayerLocation.state;
    const times = projectPrayer(snapshot.instantMs, position, preferences);
    renderPrayer({
      enabled,
      status: status === "ready" && !times ? "calculationUnavailable" : status,
      times,
      messages: prayerMessagesFor(preferences.locale),
    });
  },
});

function updatePreference(name, value) {
  settings.update(name, value);
  synchronizeControls();
  controller.refresh();
}

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("change", ({ target }) => {
  if (target === primaryCalendarSelect || target === secondaryCalendarSelect) {
    updatePreference("calendarSystem", calendarSettings.getSelection());
    return;
  }
  const numericPreference = target.name === "firstWeekday" || target.name === "fontScale";
  const value = target.type === "checkbox" ? target.checked
    : numericPreference ? Number(target.value) : target.value;
  updatePreference(target.name, value);
  if (target === prayerTimesOption && value) prayerLocation.request();
});

document.getElementById("prayer-refresh-location").addEventListener("click", prayerLocation.request);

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
document.getElementById("calendar-today").addEventListener("click", () => {
  calendar.returnToToday();
  controller.refresh();
});

window.addEventListener("storage", ({ key }) => {
  if (key !== PREFERENCES_KEY && key !== null) return;
  settings.sync();
  synchronizeControls();
  controller.refresh();
});

function updateVisibility() {
  if (document.hidden) {
    controller.pause();
  } else {
    controller.resume();
  }
}

document.addEventListener("visibilitychange", updateVisibility);
window.addEventListener("pageshow", updateVisibility);
window.addEventListener("pagehide", controller.pause);
window.addEventListener("focus", () => {
  if (!document.hidden) controller.refresh();
});

synchronizeControls();
updateVisibility();

async function restorePrayerLocation() {
  if (!prayerLocation.state.enabled) return;
  try {
    const permission = await navigator.permissions?.query({ name: "geolocation" });
    if (permission?.state === "granted" && prayerLocation.state.status === "idle") prayerLocation.request();
  } catch {
    // Browsers without a permission query can still use the location button.
  }
}

restorePrayerLocation();
