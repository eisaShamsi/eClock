import { arabic } from "../locales/ar.js";
import { createCalendarState } from "./calendar/state.js";
import { createClockController } from "./clock/controller.js";
import { createClockProjector } from "./clock/format.js";
import { convertDigits } from "./i18n/numerals.js";
import {
  CLOCK_TIME_ZONES,
  PREFERENCES_KEY,
  createPreferences,
} from "./settings/preferences.js";
import { createCalendarView, formatHijriDate } from "./ui/calendar-view.js";
import { createClockView } from "./ui/clock-view.js";
import { createDisplayView } from "./ui/display-view.js";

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
const zoneSelect = form.elements.namedItem("timeZoneChoice");
const fontScaleSelect = form.elements.namedItem("fontScale");
const applyDisplayPreferences = createDisplayView(document);
zoneSelect.replaceChildren(...CLOCK_TIME_ZONES.map((id) => (
  new Option(id === "device" ? arabic.deviceZone : arabic.zones[id], id)
)));

function synchronizeControls() {
  const {
    hourCycle, numberingSystem, showSeconds, timeZoneChoice, calendarSystem, firstWeekday,
    layout, theme, fontScale, fontFamily,
  } = settings.preferences;
  hourCycleSelect.value = hourCycle;
  for (const option of hourCycleSelect.options) {
    const label = arabic.hourFormats[numberingSystem][option.value];
    if (option.textContent !== label) option.textContent = label;
  }
  form.elements.namedItem("numberingSystem").value = numberingSystem;
  form.elements.namedItem("showSeconds").checked = showSeconds;
  zoneSelect.value = timeZoneChoice;
  form.elements.namedItem("calendarSystem").value = calendarSystem;
  form.elements.namedItem("firstWeekday").value = String(firstWeekday);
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
    const { calendarSystem, firstWeekday, numberingSystem, timeZoneChoice, hourCycle } = settings.preferences;
    calendar.setToday(snapshot.gregorianDate);
    calendar.setCalendar(calendarSystem);
    const hijriDate = calendarSystem === "hijri"
      ? formatHijriDate(snapshot.gregorianDate, numberingSystem, arabic)
      : null;
    renderClock({ ...snapshot, dateText: hijriDate ?? snapshot.dateText }, timeZoneChoice, hourCycle);
    renderCalendar(calendar.getView(firstWeekday), settings.preferences);
  },
});

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("change", ({ target }) => {
  const numericPreference = target.name === "firstWeekday" || target.name === "fontScale";
  const value = target.type === "checkbox" ? target.checked
    : numericPreference ? Number(target.value) : target.value;
  settings.update(target.name, value);
  synchronizeControls();
  controller.refresh();
});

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
