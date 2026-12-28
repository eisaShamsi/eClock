import { displaySettingsMessagesFor } from "../../locales/display-settings.js";
import { getLocale, resolveNumberingSystem } from "../i18n/locales.js";
import { convertDigits } from "../i18n/numerals.js";

const SAMPLE_DATE = Date.UTC(2026, 11, 26);

export function createDisplaySettings(document) {
  const form = document.getElementById("clock-settings");
  const presets = document.getElementById("display-preset-settings");
  const applyButton = document.getElementById("apply-display-preset");
  const status = document.getElementById("display-preset-status");
  const nightEnabled = form.elements.namedItem("nightThemeEnabled");
  const nightMode = form.elements.namedItem("nightThemeMode");
  const nightStart = form.elements.namedItem("nightThemeStart");
  const nightEnd = form.elements.namedItem("nightThemeEnd");
  const nightDetails = document.getElementById("night-theme-details");
  const nightFixed = document.getElementById("night-theme-fixed");
  const nightSolar = document.getElementById("night-theme-solar");
  const nightLocation = document.getElementById("night-theme-location");
  const nightLocationNote = document.getElementById("night-theme-location-note");
  const nightLocationMissing = document.getElementById("night-theme-location-missing");
  const labels = document.querySelectorAll("[data-display-settings-message]");
  const sampleNumbers = presets.querySelectorAll("[data-preset-number]");
  const sampleDate = presets.querySelector(".display-preset-date");
  const selectedPreset = () => presets.querySelector("input:checked")?.value;
  let labelsPack;
  let sampleContext;

  presets.addEventListener("change", () => {
    applyButton.disabled = !selectedPreset();
    status.textContent = "";
  });

  return {
    get selectedPreset() {
      return selectedPreset();
    },

    announceApplied() {
      status.textContent = labelsPack.messages.applied;
    },

    render(preferences, locationLabel = null) {
      const { locale, numberingSystem, nightThemeEnabled, nightThemeMode, nightThemeStart, nightThemeEnd } = preferences;
      const pack = displaySettingsMessagesFor(locale);
      if (pack !== labelsPack) {
        labelsPack = pack;
        for (const label of labels) {
          label.lang = pack.locale;
          label.dir = pack.direction;
          label.textContent = pack.messages[label.dataset.displaySettingsMessage];
        }
        status.lang = pack.locale;
        status.dir = pack.direction;
        if (status.textContent) status.textContent = pack.messages.applied;
      }

      const context = `${locale}/${numberingSystem}`;
      if (sampleContext !== context) {
        sampleContext = context;
        const localePack = getLocale(locale);
        const digits = resolveNumberingSystem(numberingSystem, localePack);
        for (const number of sampleNumbers) number.textContent = convertDigits(number.dataset.presetNumber, digits);
        sampleDate.textContent = new Intl.DateTimeFormat(localePack.locale, {
          weekday: "short", day: "numeric", month: "short", calendar: "gregory", timeZone: "UTC", numberingSystem: digits,
        }).format(SAMPLE_DATE);
      }

      const solar = nightThemeMode === "solar";
      nightEnabled.checked = nightThemeEnabled;
      nightMode.value = nightThemeMode;
      nightStart.value = nightThemeStart;
      nightEnd.value = nightThemeEnd;
      nightDetails.hidden = !nightThemeEnabled;
      nightDetails.disabled = !nightThemeEnabled;
      nightFixed.hidden = solar;
      nightStart.disabled = solar;
      nightEnd.disabled = solar;
      nightSolar.hidden = !solar;
      nightLocation.hidden = !locationLabel;
      nightLocation.textContent = locationLabel ?? "";
      nightLocationNote.hidden = !locationLabel;
      nightLocationMissing.hidden = Boolean(locationLabel);
    },
  };
}
