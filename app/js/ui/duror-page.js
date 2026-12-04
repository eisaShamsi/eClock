import { durorMessagesFor } from "../../locales/duror.js";
import { gregorianToOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { createDurorYear, getDurorCivilDate, getDurorReading } from "../duror/calendar.js";
import { getSuhailRegion } from "../duror/suhail.js";
import { convertDigits } from "../i18n/numerals.js";
import { createDeviceLocation } from "../location/device-location.js";
import { createDurorView } from "./duror-view.js";

function dateKey({ year, month, day }) {
  return [year, month, day].map((value, index) => String(value).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

function dateAtUtcMidnight(date) {
  const result = new Date(0);
  result.setUTCFullYear(date.year, date.month - 1, date.day);
  return result;
}

export function createDurorPage(document, geolocation, refresh) {
  const find = (id) => document.getElementById(id);
  const display = find("display");
  const page = find("duror-page");
  const launcher = find("duror-launcher");
  const open = find("duror-open");
  const back = find("duror-back");
  const heading = find("duror-heading");
  const setting = find("show-duror");
  const navigation = find("duror-navigation");
  const previous = find("duror-previous");
  const today = find("duror-today");
  const next = find("duror-next");
  const readingSection = find("duror-reading");
  const readout = find("duror-details");
  const unavailable = find("duror-unavailable");
  const displayedDate = find("duror-date");
  const cycleDay = find("duror-cycle-day");
  const suhailStart = find("duror-suhail-start");
  const useLocation = find("duror-use-location");
  const useReference = find("duror-use-reference");
  const locationStatus = find("duror-location-status");
  const locationSource = find("duror-location-source");
  const labels = [
    [open, "title"], [heading, "title"], [back, "back"],
    [find("duror-setting-label"), "show"], [previous, "previousDay"], [today, "today"], [next, "nextDay"],
    [find("duror-cycle-day-label"), "cycleDay"], [find("duror-suhail-label"), "suhailStart"],
    [find("duror-source"), "source"], [unavailable, "unavailable"],
    [useLocation, "useLocation"], [useReference, "useReferenceLocation"],
  ];

  let messages;
  let todayOrdinal = null;
  let selectedOrdinal = null;
  let yearModel;
  let yearAdjustment;
  let yearStartKey;
  let lastRender;
  let regionalStart;
  let sourceMessage = "referenceLocation";
  let requestMessage;

  if (document.documentElement.dataset.platform === "ipad") readout.tabIndex = 0;

  function renderLocation() {
    const pending = requestMessage === "locationPending";
    const showReferenceButton = pending || sourceMessage !== "referenceLocation";
    useLocation.setAttribute("aria-disabled", String(pending));
    if (!showReferenceButton && document.activeElement === useReference) useLocation.focus();
    useReference.hidden = !showReferenceButton;
    locationStatus.hidden = !requestMessage;
    locationStatus.textContent = requestMessage ? messages[requestMessage] : "";
    locationSource.textContent = messages[sourceMessage];
  }

  const location = createDeviceLocation(geolocation, () => {
    const { status, position } = location.state;
    if (status === "ready") {
      regionalStart = getSuhailRegion(position.latitude, position.longitude) ?? undefined;
      sourceMessage = regionalStart
        ? (regionalStart.source === "zayed" ? "locationUsed" : "locationReferenceCity")
        : "suhailNotVisible";
      requestMessage = undefined;
      location.clear();
    } else {
      requestMessage = status === "locating" ? "locationPending" : status;
    }
    renderLocation();
    refresh();
  });

  function selectDate(ordinal) {
    if (!ordinalToGregorian(ordinal)) return;
    selectedOrdinal = ordinal;
    refresh();
  }

  const renderWheel = createDurorView(document, {
    onDateChange(dayIndex) {
      if (yearModel) {
        const date = getDurorCivilDate(yearModel.year, dayIndex);
        if (date) selectDate(gregorianToOrdinal(date));
      }
    },
  });

  function showPage(visible) {
    display.hidden = visible;
    page.hidden = !visible;
    location.setEnabled(visible);
    if (!visible) requestMessage = undefined;
    lastRender = null;
  }

  open.addEventListener("click", () => {
    if (launcher.hidden) return;
    showPage(true);
    renderLocation();
    refresh();
    heading.focus();
  });
  back.addEventListener("click", () => {
    showPage(false);
    open.focus();
  });
  previous.addEventListener("click", () => selectDate((selectedOrdinal ?? todayOrdinal) - 1));
  next.addEventListener("click", () => selectDate((selectedOrdinal ?? todayOrdinal) + 1));
  today.addEventListener("click", () => {
    selectedOrdinal = null;
    refresh();
  });
  useLocation.addEventListener("click", location.request);
  useReference.addEventListener("click", () => {
    location.clear();
    regionalStart = undefined;
    sourceMessage = "referenceLocation";
    requestMessage = undefined;
    renderLocation();
    refresh();
  });

  return {
    applySettings({ showDuror, locale }) {
      setting.checked = showDuror;
      launcher.hidden = !showDuror;
      if (!showDuror) {
        if (!page.hidden) showPage(false);
        regionalStart = undefined;
        sourceMessage = "referenceLocation";
      }

      const nextMessages = durorMessagesFor(locale);
      if (nextMessages !== messages) {
        messages = nextMessages;
        for (const [element, label] of labels) element.textContent = messages[label];
        navigation.setAttribute("aria-label", messages.date);
        readout.setAttribute("aria-label", messages.overview);
        renderLocation();
      }
    },
    render(clockDate, { numberingSystem, hijriAdjustment, locale }, calendarMessages) {
      todayOrdinal = gregorianToOrdinal(clockDate);
      if (page.hidden) return;

      const ordinal = selectedOrdinal ?? todayOrdinal;
      const date = ordinalToGregorian(ordinal);
      if (!date) {
        unavailable.hidden = false;
        readingSection.hidden = true;
        lastRender = null;
        return;
      }
      const startKey = regionalStart ? `${regionalStart.month}/${regionalStart.day}` : "";
      const renderKey = `${ordinal}/${locale}/${numberingSystem}/${hijriAdjustment}/${startKey}`;
      today.disabled = todayOrdinal === null;
      if (lastRender === renderKey) return;
      lastRender = renderKey;

      if (yearModel?.year !== date.year || yearAdjustment !== hijriAdjustment || yearStartKey !== startKey) {
        yearModel = createDurorYear(date.year, hijriAdjustment, regionalStart);
        yearAdjustment = hijriAdjustment;
        yearStartKey = startKey;
      }
      const reading = getDurorReading(date, regionalStart);
      const available = Boolean(yearModel && reading);
      unavailable.hidden = available;
      readingSection.hidden = !available;
      if (!available) return;

      const dateFormatter = new Intl.DateTimeFormat(locale, {
        calendar: "gregory", numberingSystem, timeZone: "UTC",
        weekday: "long", day: "numeric", month: "long", year: "numeric",
      });
      const formatDate = (civilDate) => convertDigits(dateFormatter.format(dateAtUtcMidnight(civilDate)), numberingSystem);
      const dateLabel = formatDate(date);
      displayedDate.dateTime = dateKey(date);
      displayedDate.textContent = dateLabel;
      cycleDay.textContent = convertDigits(String(reading.cycleDay), numberingSystem);
      if (reading.cycleStart) {
        suhailStart.dateTime = dateKey(reading.cycleStart);
        suhailStart.textContent = formatDate(reading.cycleStart);
      } else {
        suhailStart.removeAttribute("datetime");
        suhailStart.textContent = "—";
      }
      previous.disabled = !ordinalToGregorian(ordinal - 1);
      next.disabled = !ordinalToGregorian(ordinal + 1);

      renderWheel({
        ...yearModel, locale, numberingSystem, selectedDay: reading.selectedDay,
        dateLabel, messages, calendarMessages,
      });
    },
  };
}
