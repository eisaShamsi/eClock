import { gregorianCivilOrdinal } from "../calendar/gregorian.js";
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

function formatCalendarDate(date, system, numberingSystem, messages, includeDay = false) {
  const names = monthNames(system, messages, includeDay);
  const pattern = includeDay ? messages.calendarFormats.date : messages.calendarFormats.month;
  return convertDigits(fillPattern(pattern, {
    day: date.day,
    month: names[date.month - 1],
    year: date.year,
    era: messages.calendarEra[system],
  }), numberingSystem);
}

function formatSecondaryRange(weeks, system, numberingSystem, messages) {
  const dates = weeks.flat().filter(Boolean);
  if (!dates.length) return "";

  const first = dates[0];
  const last = dates.at(-1);
  const end = formatCalendarDate(last, system, numberingSystem, messages);
  if (first.month === last.month && first.year === last.year) return end;

  const names = monthNames(system, messages, false);
  const start = first.year === last.year ? names[first.month - 1]
    : formatCalendarDate(first, system, numberingSystem, messages);
  return convertDigits(fillPattern(messages.calendarFormats.range, { start, end }), numberingSystem);
}

export function formatHijriDate(gregorianDate, numberingSystem, messages, adjustment) {
  const ordinal = gregorianCivilOrdinal(gregorianDate);
  const hijri = hijriDateOnCivilDay(ordinal, adjustment);
  if (!hijri) return null;

  return fillPattern(messages.calendarFormats.weekdayDate, {
    weekday: messages.weekdays[weekdayFromOrdinal(ordinal)],
    date: formatCalendarDate(hijri, "hijri", numberingSystem, messages, true),
  });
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

  return function renderCalendar(view, { calendarSystem, numberingSystem, hijriAdjustment }) {
    const { primary, secondary } = CALENDAR_MODES[calendarSystem];
    note.hidden = primary !== "hijri" && secondary !== "hijri";
    adjustmentNote.hidden = hijriAdjustment === 0;
    const adjustmentLabel = convertDigits(messages.hijriAdjustmentLabels[hijriAdjustment] ?? "", numberingSystem);
    if (adjustmentNote.textContent !== adjustmentLabel) adjustmentNote.textContent = adjustmentLabel;

    if (view === lastView && numberingSystem === lastNumberingSystem) return;
    lastView = view;
    lastNumberingSystem = numberingSystem;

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

    const title = formatCalendarDate(view, primary, numberingSystem, messages);
    if (heading.textContent !== title) heading.textContent = title;
    const range = secondary
      ? formatSecondaryRange(view.secondaryWeeks, secondary, numberingSystem, messages)
      : "";
    secondaryHeading.hidden = !range;
    if (secondaryHeading.textContent !== range) secondaryHeading.textContent = range;

    weekdayRow.replaceChildren(...view.weekdays.map((weekday) => {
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
    }));

    days.replaceChildren(...view.weeks.map((week, weekIndex) => {
      const row = document.createElement("tr");
      week.forEach((day, weekdayIndex) => {
        const cell = document.createElement("td");
        if (day !== null) {
          const primaryDay = document.createElement("span");
          primaryDay.className = "calendar-day-primary";
          primaryDay.textContent = convertDigits(String(day), numberingSystem);
          cell.append(primaryDay);
          if (day === view.todayDay) cell.setAttribute("aria-current", "date");

          const secondDate = view.secondaryWeeks?.[weekIndex][weekdayIndex];
          if (secondDate) {
            const secondaryDay = document.createElement("span");
            secondaryDay.className = "calendar-day-secondary";
            secondaryDay.textContent = convertDigits(String(secondDate.day), numberingSystem);
            cell.append(secondaryDay);
            const firstDate = { year: view.year, month: view.month, day };
            const primaryLabel = formatCalendarDate(firstDate, primary, numberingSystem, messages, true);
            const secondaryLabel = formatCalendarDate(secondDate, secondary, numberingSystem, messages, true);
            cell.setAttribute("aria-label", fillPattern(messages.calendarFormats.datePair, {
              primary: primaryLabel,
              secondary: secondaryLabel,
            }));
          }
        }
        row.append(cell);
      });
      return row;
    }));
  };
}
