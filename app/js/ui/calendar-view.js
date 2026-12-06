import { gregorianCivilOrdinal } from "../calendar/gregorian.js";
import { formatInternationalDate, formatInternationalDay, isInternationalCalendar } from "../calendar/international.js";
import { CALENDAR_MODES, hijriDateOnCivilDay } from "../calendar/modes.js";
import { weekdayFromOrdinal } from "../calendar/shared.js";
import { convertDigits } from "../i18n/numerals.js";

function fillPattern(pattern, values) {
  return pattern.replace(/\{([a-z]+)\}/gi, (_, name) => values[name] ?? "");
}

function monthNames(system, messages, includeDay) {
  const names = system === "hijri" ? "hijriMonths" : "months";
  return (includeDay && messages[`${names}InDate`]) || messages[names];
}

function calendarFormats(system, messages) {
  return system === "gregory" ? (messages.gregorianCalendarFormats ?? messages.calendarFormats)
    : messages.calendarFormats;
}

function formatCalendarDate(date, system, numberingSystem, messages, includeDay = false, weekday) {
  if (isInternationalCalendar(system)) {
    return formatInternationalDate(date.ordinal, system, messages.locale, numberingSystem);
  }

  const names = monthNames(system, messages, includeDay);
  const formats = calendarFormats(system, messages);
  const pattern = (weekday && formats.fullDate) || (includeDay ? formats.date : formats.month);
  const text = convertDigits(fillPattern(pattern, {
    day: date.day,
    month: names[date.month - 1],
    year: date.year,
    era: messages.calendarEra[system],
    weekday,
  }), numberingSystem);
  return weekday && !formats.fullDate ? fillPattern(formats.weekdayDate, { weekday, date: text }) : text;
}

function formatSecondaryRange(weeks, system, numberingSystem, messages) {
  const dates = weeks.flat().filter(Boolean);
  if (!dates.length) return "";

  const first = dates[0];
  const last = dates.at(-1);
  const { range, fullDate } = calendarFormats(system, messages);
  if (isInternationalCalendar(system)) {
    const start = formatCalendarDate(first, system, numberingSystem, messages, true);
    const end = formatCalendarDate(last, system, numberingSystem, messages, true);
    if (!start || !end) return start ?? end ?? "";
    return dates.length === 1 ? start : fillPattern(range, { start, end });
  }

  const end = formatCalendarDate(last, system, numberingSystem, messages);
  if (first.month === last.month && first.year === last.year) return end;

  const names = monthNames(system, messages, false);
  const start = first.year === last.year && !fullDate ? names[first.month - 1]
    : formatCalendarDate(first, system, numberingSystem, messages);
  return convertDigits(fillPattern(range, { start, end }), numberingSystem);
}

export function formatHijriDate(gregorianDate, numberingSystem, messages, adjustment, { includeWeekday = true } = {}) {
  const ordinal = gregorianCivilOrdinal(gregorianDate);
  const hijri = hijriDateOnCivilDay(ordinal, adjustment);
  if (!hijri) return null;

  const weekday = includeWeekday ? messages.weekdays[weekdayFromOrdinal(ordinal)] : undefined;
  return formatCalendarDate(hijri, "hijri", numberingSystem, messages, true, weekday);
}

export function formatSecondaryCalendarDate(gregorianDate, system, numberingSystem, messages) {
  return formatInternationalDate(
    gregorianCivilOrdinal(gregorianDate), system, messages.locale, numberingSystem,
  );
}

export function createCalendarView(document, messages) {
  const section = document.getElementById("calendar");
  const heading = document.getElementById("calendar-heading");
  const secondaryHeading = document.getElementById("calendar-secondary-heading");
  const weekdayRow = document.getElementById("calendar-weekdays");
  const days = document.getElementById("calendar-days");
  const table = days.closest("table");
  const today = document.getElementById("calendar-today");
  const note = document.getElementById("calendar-note");
  const adjustmentNote = document.getElementById("calendar-adjustment-note");
  const navigation = [
    [-12, "canPreviousYear"],
    [-1, "canPreviousMonth"],
    [1, "canNextMonth"],
    [12, "canNextYear"],
  ].map(([steps, availability]) => ({
    element: section.querySelector(`[data-calendar-step="${steps}"]`),
    availability,
  }));
  let lastView;
  let lastNumberingSystem;
  let lastShowWeekNumbers;
  let selectedButton;
  let lastSelectedOrdinal;

  return function renderCalendar(view, { calendarSystem, numberingSystem, hijriAdjustment, showWeekNumbers = false }, selectedOrdinal) {
    const { primary, secondary: selectedSecondary } = CALENDAR_MODES[calendarSystem];
    const usesCalculatedHijri = primary === "hijri" || selectedSecondary === "hijri";
    note.hidden = !usesCalculatedHijri;
    adjustmentNote.hidden = !usesCalculatedHijri || hijriAdjustment === 0;
    const adjustmentLabel = convertDigits(messages.hijriAdjustmentLabels[hijriAdjustment] ?? "", numberingSystem);
    if (adjustmentNote.textContent !== adjustmentLabel) adjustmentNote.textContent = adjustmentLabel;

    if (view === lastView && numberingSystem === lastNumberingSystem && showWeekNumbers === lastShowWeekNumbers) {
      if (lastSelectedOrdinal !== selectedOrdinal) {
        selectedButton?.setAttribute("aria-pressed", "false");
        selectedButton = Number.isSafeInteger(selectedOrdinal)
          ? days.querySelector(`[data-calendar-ordinal="${selectedOrdinal}"]`) : null;
        selectedButton?.setAttribute("aria-pressed", "true");
        lastSelectedOrdinal = selectedOrdinal;
      }
      return;
    }
    lastView = view;
    lastNumberingSystem = numberingSystem;
    lastShowWeekNumbers = showWeekNumbers;
    lastSelectedOrdinal = selectedOrdinal;
    selectedButton = null;

    table.hidden = !view;
    today.disabled = !view;
    for (const { element, availability } of navigation) {
      element.disabled = !view?.[availability];
    }
    if (!view) {
      heading.textContent = messages.calendarOutOfRange;
      secondaryHeading.hidden = true;
      return;
    }

    const { secondarySystem: secondary } = view;
    const usesInternationalCalendar = isInternationalCalendar(secondary);
    const title = formatCalendarDate(view, primary, numberingSystem, messages);
    if (heading.textContent !== title) heading.textContent = title;
    const range = secondary
      ? formatSecondaryRange(view.secondaryWeeks, secondary, numberingSystem, messages)
      : "";
    secondaryHeading.hidden = !range;
    if (secondaryHeading.textContent !== range) secondaryHeading.textContent = range;

    const weekdayHeaders = view.weekdays.map((weekday) => {
      const header = document.createElement("th");
      header.scope = "col";
      header.setAttribute("aria-label", messages.weekdays[weekday]);
      const full = document.createElement("span");
      full.className = "weekday-full";
      full.textContent = messages.weekdays[weekday];
      const short = document.createElement("span");
      short.className = "weekday-short";
      short.textContent = messages.weekdayShort[weekday];
      header.append(full, short);
      return header;
    });
    if (showWeekNumbers) {
      const weekHeader = document.createElement("th");
      weekHeader.scope = "col";
      weekHeader.className = "week-number-heading";
      weekHeader.textContent = messages.ui.weekNumber;
      weekdayHeaders.unshift(weekHeader);
    }
    weekdayRow.replaceChildren(...weekdayHeaders);

    const focusedOrdinal = days.contains(document.activeElement) ? document.activeElement.dataset.calendarOrdinal : null;
    days.replaceChildren(...view.weeks.map((week, weekIndex) => {
      const row = document.createElement("tr");
      if (showWeekNumbers) {
        const weekHeader = document.createElement("th");
        weekHeader.scope = "row";
        weekHeader.className = "week-number";
        weekHeader.textContent = convertDigits(String(view.weekNumbers[weekIndex]), numberingSystem);
        row.append(weekHeader);
      }
      week.forEach((day, weekdayIndex) => {
        const cell = document.createElement("td");
        if (day !== null) {
          const ordinal = view.firstOrdinal + day - 1;
          const button = document.createElement("button");
          button.type = "button";
          button.className = "calendar-day";
          button.dataset.calendarOrdinal = String(ordinal);
          button.setAttribute("aria-pressed", String(ordinal === selectedOrdinal));
          if (ordinal === selectedOrdinal) selectedButton = button;
          if (day === view.todayDay) button.setAttribute("aria-current", "date");
          const firstDate = { year: view.year, month: view.month, day };
          const weekday = messages.weekdays[view.weekdays[weekdayIndex]];
          const primaryLabel = formatCalendarDate(firstDate, primary, numberingSystem, messages, true, weekday);
          let label = primaryLabel;
          const primaryDay = document.createElement("span");
          primaryDay.className = "calendar-day-primary";
          primaryDay.textContent = convertDigits(String(day), numberingSystem);
          button.append(primaryDay);

          const secondDate = view.secondaryWeeks?.[weekIndex][weekdayIndex];
          if (secondDate) {
            const secondaryText = usesInternationalCalendar
              ? formatInternationalDay(secondDate.ordinal, secondary, messages.locale, numberingSystem)
              : convertDigits(String(secondDate.day), numberingSystem);
            const secondaryLabel = formatCalendarDate(secondDate, secondary, numberingSystem, messages, true);
            if (secondaryText && secondaryLabel) {
              const secondaryDay = document.createElement("span");
              secondaryDay.className = "calendar-day-secondary";
              secondaryDay.textContent = secondaryText;
              button.append(secondaryDay);
              label = fillPattern(messages.calendarFormats.datePair, {
                primary: primaryLabel,
                secondary: secondaryLabel,
              });
            }
          }
          button.setAttribute("aria-label", label);
          cell.append(button);
        }
        row.append(cell);
      });
      return row;
    }));
    if (focusedOrdinal) days.querySelector(`[data-calendar-ordinal="${focusedOrdinal}"]`)?.focus({ preventScroll: true });
  };
}
