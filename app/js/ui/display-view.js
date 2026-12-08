import { clockDisplayLabelsFor } from "../../locales/clock-display.js";

export function createDisplayView(document) {
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const fontNote = document.getElementById("font-family-note");
  const styleSelect = document.getElementById("clock-style");
  const faceSelect = document.getElementById("analog-face");
  const faceSetting = document.getElementById("analog-face-setting");
  const digitalSecondsSetting = document.getElementById("digital-seconds-setting");
  const tickSetting = document.getElementById("play-clock-tick-setting");
  const tickInput = document.getElementById("play-clock-tick");
  const tickLabel = document.getElementById("play-clock-tick-label");
  const analogArea = document.getElementById("analog-clock-area");
  const analogDial = document.getElementById("analog-dial");
  const [styleLabel, faceLabel] = document.querySelectorAll("[data-clock-display-label]");
  let previousFontScale;
  let previousLocale;

  return function applyDisplayPreferences(preferences, useDarkTheme) {
    const { locale, clockStyle, analogFace, playClockTick, theme, fontScale, fontFamily } = preferences;
    if (previousLocale !== locale) {
      previousLocale = locale;
      const [style, digital, analog, face, classic, instrument, railway, clockTick] = clockDisplayLabelsFor(locale);
      styleLabel.textContent = style;
      faceLabel.textContent = face;
      styleSelect.options[0].textContent = digital;
      styleSelect.options[1].textContent = analog;
      faceSelect.options[0].textContent = classic;
      faceSelect.options[1].textContent = instrument;
      faceSelect.options[2].textContent = railway;
      tickLabel.textContent = clockTick;
    }

    if (root.dataset.clockStyle !== clockStyle) {
      root.dataset.clockStyle = clockStyle;
      styleSelect.value = clockStyle;
      const analog = clockStyle === "analog";
      digitalSecondsSetting.hidden = analog;
      faceSetting.hidden = !analog;
      tickSetting.hidden = !analog;
      analogArea.hidden = !analog;
      analogDial.hidden = !analog;
    }

    if (root.dataset.analogFace !== analogFace) {
      root.dataset.analogFace = analogFace;
      faceSelect.value = analogFace;
    }

    tickInput.checked = playClockTick;

    const effectiveTheme = useDarkTheme ? "dark" : theme;
    if (root.dataset.theme !== effectiveTheme) {
      root.dataset.theme = effectiveTheme;
      const styles = document.defaultView.getComputedStyle(root);
      themeColor.content = styles.getPropertyValue("--color-bg").trim();
    }

    if (previousFontScale !== fontScale) {
      root.style.setProperty("--font-scale", String(fontScale / 100));
      previousFontScale = fontScale;
    }

    if (root.dataset.fontFamily !== fontFamily) {
      root.dataset.fontFamily = fontFamily;
      fontNote.hidden = fontFamily !== "dubai" && fontFamily !== "calibri";
    }
  };
}
