import { arabic } from "../locales/ar.js";
import { CALENDAR_MODES } from "./calendar/modes.js";
import { createCalendarState } from "./calendar/state.js";
import { createClockController } from "./clock/controller.js";
import { createClockProjector } from "./clock/format.js";
import { getSelectableTimeZones } from "./clock/time-zones.js";
import { convertDigits } from "./i18n/numerals.js";
import {
  PREFERENCES_KEY,
  createPreferences,
} from "./settings/preferences.js";
import { createCalendarView, formatHijriDate } from "./ui/calendar-view.js";
import { createClockView } from "./ui/clock-view.js";
import { createDisplayView } from "./ui/display-view.js";
import { createTimeZoneSelect } from "./ui/time-zone-view.js";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const settings = createPreferences(browserStorage());
document.documentElement.lang = arabic.locale;
document.documentElement.dir = arabic.direction;
const form = document.getElementById("clock-settings");
const settingsStatus = document.getElementById("settings-status");
const hourCycleSelect = form.elements.namedItem("hourCycle");
const selectTimeZone = createTimeZoneSelect(
  form.elements.namedItem("timeZoneChoice"), getSelectableTimeZones(), arabic,
);
const fontScaleSelect = form.elements.namedItem("fontScale");
const adjustmentValue = document.getElementById("hijri-adjustment-value");
const adjustmentMinus = document.getElementById("hijri-adjustment-minus");
const adjustmentPlus = document.getElementById("hijri-adjustment-plus");
const adjustmentReset = document.getElementById("hijri-adjustment-reset");
const applyDisplayPreferences = createDisplayView(document);

function synchronizeControls() {
  const {
    hourCycle, numberingSystem, showSeconds, timeZoneChoice, calendarSystem, firstWeekday,
    layout, theme, fontScale, fontFamily, hijriAdjustment,
  } = settings.preferences;
  hourCycleSelect.value = hourCycle;
  for (const option of hourCycleSelect.options) {
    const label = arabic.hourFormats[numberingSystem][option.value];
    if (option.textContent !== label) option.textContent = label;
  }
  form.elements.namedItem("numberingSystem").value = numberingSystem;
  form.elements.namedItem("showSeconds").checked = showSeconds;
  selectTimeZone(timeZoneChoice);
  form.elements.namedItem("calendarSystem").value = calendarSystem;
  form.elements.namedItem("firstWeekday").value = String(firstWeekday);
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
  const percent = numberingSystem === "arab" ? "٪" : "%";
  for (const option of fontScaleSelect.options) {
    const label = convertDigits(option.value, numberingSystem) + percent;
    if (option.textContent !== label) option.textContent = label;
  }
  applyDisplayPreferences(settings.preferences);

  const status = settings.unsaved ? arabic.saveUnavailable : "";
  if (settingsStatus.textContent !== status) settingsStatus.textContent = status;
}

const calendar = createCalendarState();
const renderCalendar = createCalendarView(document, arabic);
const renderClock = createClockView(document, arabic);
const controller = createClockController({
  nowMs: Date.now,
  setTimer: (callback, delay) => window.setTimeout(callback, delay),
  clearTimer: (timer) => window.clearTimeout(timer),
  readPreferences: () => ({ ...settings.preferences, locale: arabic.locale }),
  projectClock: createClockProjector(),
  render(snapshot) {
    const {
      calendarSystem, firstWeekday, numberingSystem, timeZoneChoice, hourCycle, hijriAdjustment,
    } = settings.preferences;
    const { primary, secondary } = CALENDAR_MODES[calendarSystem];
    calendar.setToday(snapshot.gregorianDate);
    calendar.setCalendar(calendarSystem, hijriAdjustment);
    const hijriDate = primary === "hijri" || secondary === "hijri"
      ? formatHijriDate(snapshot.gregorianDate, numberingSystem, arabic, hijriAdjustment)
      : null;
    const dateText = primary === "hijri" ? hijriDate : snapshot.dateText;
    const secondaryDateText = secondary === "hijri" ? hijriDate
      : secondary === "gregory" ? snapshot.dateText : null;
    renderClock({ ...snapshot, dateText, secondaryDateText }, timeZoneChoice, hourCycle);
    renderCalendar(calendar.getView(firstWeekday), settings.preferences);
  },
});

function updatePreference(name, value) {
  settings.update(name, value);
  synchronizeControls();
  controller.refresh();
}

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("change", ({ target }) => {
  const numericPreference = target.name === "firstWeekday" || target.name === "fontScale";
  const value = target.type === "checkbox" ? target.checked
    : numericPreference ? Number(target.value) : target.value;
  updatePreference(target.name, value);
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
