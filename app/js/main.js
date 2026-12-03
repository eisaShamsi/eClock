import { arabic } from "../locales/ar.js";
import { createClockController } from "./clock/controller.js";
import { createClockProjector } from "./clock/format.js";
import {
  CLOCK_SETTINGS_KEY,
  CLOCK_TIME_ZONES,
  createClockSettings,
} from "./settings/clock-preferences.js";
import { createClockView } from "./ui/clock-view.js";

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const settings = createClockSettings(browserStorage());
document.documentElement.lang = arabic.locale;
document.documentElement.dir = arabic.direction;
const form = document.getElementById("clock-settings");
const settingsStatus = document.getElementById("settings-status");
const hourCycleSelect = form.elements.namedItem("hourCycle");
const zoneSelect = form.elements.namedItem("timeZoneChoice");
zoneSelect.replaceChildren(...CLOCK_TIME_ZONES.map((id) => (
  new Option(id === "device" ? arabic.deviceZone : arabic.zones[id], id)
)));

function synchronizeControls() {
  const { hourCycle, numberingSystem, showSeconds, timeZoneChoice } = settings.preferences;
  hourCycleSelect.value = hourCycle;
  for (const option of hourCycleSelect.options) {
    const label = arabic.hourFormats[numberingSystem][option.value];
    if (option.textContent !== label) option.textContent = label;
  }
  form.elements.namedItem("numberingSystem").value = numberingSystem;
  form.elements.namedItem("showSeconds").checked = showSeconds;
  zoneSelect.value = timeZoneChoice;

  const status = settings.unsaved ? arabic.saveUnavailable : "";
  if (settingsStatus.textContent !== status) settingsStatus.textContent = status;
}

const renderClock = createClockView(document, arabic);
const controller = createClockController({
  nowMs: Date.now,
  setTimer: (callback, delay) => window.setTimeout(callback, delay),
  clearTimer: (timer) => window.clearTimeout(timer),
  readPreferences: () => ({ ...settings.preferences, locale: arabic.locale }),
  projectClock: createClockProjector(),
  render: (snapshot) => renderClock(snapshot, settings.preferences.timeZoneChoice),
});

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("change", ({ target }) => {
  settings.update(target.name, target.type === "checkbox" ? target.checked : target.value);
  synchronizeControls();
  controller.refresh();
});

window.addEventListener("storage", ({ key }) => {
  if (key !== CLOCK_SETTINGS_KEY && key !== null) return;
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
