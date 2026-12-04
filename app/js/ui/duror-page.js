import { durorMessagesFor } from "../../locales/duror.js";
import { gregorianToOrdinal, ordinalToGregorian } from "../calendar/gregorian.js";
import { createDurorYear, getDurorCivilDate, getDurorReading } from "../duror/calendar.js";
import { convertDigits } from "../i18n/numerals.js";
import { createDurorView } from "./duror-view.js";

function dateKey({ year, month, day }) {
  return [year, month, day].map((value, index) => String(value).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

function dateAtUtcMidnight(date) {
  const result = new Date(0);
  result.setUTCFullYear(date.year, date.month - 1, date.day);
  return result;
}

export function createDurorPage(document, refresh) {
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
  const unavailable = find("duror-unavailable");
  const displayedDate = find("duror-date");
  const cycleDay = find("duror-cycle-day");
  const suhailStart = find("duror-suhail-start");
  const labels = [
    [open, "title"], [heading, "title"], [back, "back"],
    [find("duror-setting-label"), "show"], [previous, "previousDay"], [today, "today"], [next, "nextDay"],
    [find("duror-cycle-day-label"), "cycleDay"], [find("duror-suhail-label"), "suhailStart"],
    [find("duror-source"), "source"], [unavailable, "unavailable"],
  ];

  let messages;
  let todayOrdinal = null;
  let selectedOrdinal = null;
  let yearModel;
  let yearAdjustment;
  let lastRender;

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
    lastRender = null;
  }

  open.addEventListener("click", () => {
    if (launcher.hidden) return;
    showPage(true);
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

  return {
    applySettings({ showDuror, locale }) {
      setting.checked = showDuror;
      launcher.hidden = !showDuror;
      if (!showDuror && !page.hidden) showPage(false);

      const nextMessages = durorMessagesFor(locale);
      if (nextMessages !== messages) {
        messages = nextMessages;
        for (const [element, label] of labels) element.textContent = messages[label];
        navigation.setAttribute("aria-label", messages.date);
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
      const renderKey = `${ordinal}/${locale}/${numberingSystem}/${hijriAdjustment}`;
      today.disabled = todayOrdinal === null;
      if (lastRender === renderKey) return;
      lastRender = renderKey;

      if (yearModel?.year !== date.year || yearAdjustment !== hijriAdjustment) {
        yearModel = createDurorYear(date.year, hijriAdjustment);
        yearAdjustment = hijriAdjustment;
      }
      const reading = getDurorReading(date);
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
