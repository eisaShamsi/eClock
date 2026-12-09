import { astronomyMessagesFor } from "../../locales/astronomy.js";

function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function updateAttribute(element, name, value) {
  if (value === null) {
    if (element.hasAttribute(name)) element.removeAttribute(name);
  } else if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
}

function setTime(element, alternative, text, instantMs, timeDirection) {
  const digits = element.firstElementChild;
  updateText(digits, text ?? "—");
  updateAttribute(digits, "dir", timeDirection);
  updateAttribute(digits, "aria-hidden", text ? null : "true");
  updateAttribute(element, "datetime", text && Number.isFinite(instantMs) ? new Date(instantMs).toISOString() : null);
  const showAlternative = !text;
  if (alternative.hidden === showAlternative) alternative.hidden = !showAlternative;
}

// Walk the illuminated limb, then the projected elliptical terminator.
// The canonical path is waxing. Waning mirrors it before applying the observer angle.
function illuminatedPath(illumination) {
  const fraction = Math.round(Math.max(0, Math.min(1, illumination)) * 1000) / 1000;
  if (fraction === 0) return "";
  const radius = Math.round(Math.abs(1 - 2 * fraction) * 100) / 10;
  const terminator = radius > 0 ? `A ${radius} 10 0 0 ${fraction > 0.5 ? 1 : 0} 12 2` : "L 12 2";
  return `M 12 2 A 10 10 0 0 1 12 22 ${terminator} Z`;
}

export function createAstronomyView(document) {
  const display = document.getElementById("astronomy-display");
  const dial = document.getElementById("analog-dial");
  const moonPath = document.getElementById("astronomy-moon-light");
  const moonOrientation = document.getElementById("astronomy-moon-orientation");
  const phaseName = document.getElementById("astronomy-phase-name");
  const sunriseLabel = document.getElementById("astronomy-sunrise-label");
  const sunsetLabel = document.getElementById("astronomy-sunset-label");
  const riseTime = document.getElementById("astronomy-sunrise");
  const sunsetTime = document.getElementById("astronomy-sunset");
  const sunriseUnavailable = document.getElementById("astronomy-sunrise-unavailable");
  const sunsetUnavailable = document.getElementById("astronomy-sunset-unavailable");
  const status = document.getElementById("astronomy-status");
  const statusCaption = document.getElementById("astronomy-status-caption");
  const statusDescription = document.getElementById("astronomy-status-description");
  const analogSummary = document.getElementById("astronomy-analog-summary");
  const digitalContainer = display.parentElement;
  let messages;

  return function renderAstronomy(model) {
    if (!model) {
      if (!display.hidden) display.hidden = true;
      if (!analogSummary.hidden) analogSummary.hidden = true;
      return;
    }
    const {
      locale, clockStyle, moon, hasLocation, sunrise, sunset, sunriseInstantMs, sunsetInstantMs, timeDirection = "auto",
    } = model;
    const localized = astronomyMessagesFor(locale);
    if (messages !== localized) {
      messages = localized;
      display.setAttribute("aria-label", messages.title);
      updateText(sunriseLabel, messages.sunrise);
      updateText(sunsetLabel, messages.sunset);
      updateText(sunriseUnavailable, messages.unavailable);
      updateText(sunsetUnavailable, messages.unavailable);
    }

    const analogSurface = clockStyle === "analog" ? dial.firstElementChild : null;
    if (analogSurface && display.parentElement !== analogSurface) {
      analogSurface.insertBefore(display, analogSurface.querySelector(".analog-hand-hour"));
    } else if (!analogSurface && display.parentElement !== digitalContainer) {
      analogSummary.before(display);
    }
    if (analogSummary.hidden === Boolean(analogSurface)) analogSummary.hidden = !analogSurface;
    if (display.hidden) display.hidden = false;

    const phase = messages.phases[moon?.phase] ?? messages.unavailable;
    const rotation = Number.isFinite(moon?.rotationDeg) ? Math.round(moon.rotationDeg * 10) / 10 : 0;
    updateAttribute(moonPath, "d", illuminatedPath(moon?.illumination ?? 0));
    updateAttribute(moonPath, "transform", moon?.waxing === false ? "translate(24 0) scale(-1 1)" : null);
    updateAttribute(moonOrientation, "transform", rotation ? `rotate(${rotation} 12 12)` : null);
    updateText(phaseName, phase);

    const available = hasLocation ?? Boolean(sunrise || sunset);
    const showStatus = !available || (!sunrise && !sunset);
    if (status.hidden === showStatus) status.hidden = !showStatus;
    if (showStatus) {
      updateText(statusCaption, available ? messages.unavailable : messages.locationRequired);
      updateText(statusDescription, available ? `${messages.sunrise} · ${messages.sunset} · ${messages.unavailable}` : messages.noLocation);
    }
    const solarState = !available ? "missing" : showStatus ? "unavailable" : "available";
    if (display.dataset.solar !== solarState) display.dataset.solar = solarState;
    setTime(riseTime, sunriseUnavailable, sunrise, sunriseInstantMs, timeDirection);
    setTime(sunsetTime, sunsetUnavailable, sunset, sunsetInstantMs, timeDirection);

    if (analogSurface) {
      const solarSummary = available
        ? `${messages.sunrise} ${sunrise ?? messages.unavailable}. ${messages.sunset} ${sunset ?? messages.unavailable}.`
        : messages.noLocation;
      updateText(analogSummary, `${messages.title}. ${phase}. ${solarSummary}`);
    }
  };
}
