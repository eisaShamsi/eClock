import { gregorianCivilOrdinal } from "../calendar/gregorian.js";
import { ordinalToHijri } from "../calendar/hijri.js";
import { weekdayFromOrdinal } from "../calendar/shared.js";
import { convertDigits } from "../i18n/numerals.js";

export function formatHijriDate(gregorianDate, numberingSystem, messages) {
  const ordinal = gregorianCivilOrdinal(gregorianDate);
  const hijri = ordinalToHijri(ordinal);
  if (!hijri) return null;

  const weekday = messages.weekdays[weekdayFromOrdinal(ordinal)];
  const month = messages.hijriMonths[hijri.month - 1];
  return convertDigits(`${weekday}، ${hijri.day} ${month} ${hijri.year} ${messages.calendarEra.hijri}`, numberingSystem);
}

export function createCalendarView(document, messages) {
  const section = document.getElementById("calendar");
  const heading = document.getElementById("calendar-heading");
  const weekdayRow = document.getElementById("calendar-weekdays");
  const days = document.getElementById("calendar-days");
  const table = days.closest("table");
  const today = document.getElementById("calendar-today");
  const note = document.getElementById("calendar-note");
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

  return function renderCalendar(view, { calendarSystem, numberingSystem }) {
    note.hidden = calendarSystem !== "hijri";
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
      return;
    }

    const names = calendarSystem === "hijri" ? messages.hijriMonths : messages.months;
    const year = convertDigits(String(view.year), numberingSystem);
    const title = `${names[view.month - 1]} ${year} ${messages.calendarEra[calendarSystem]}`;
    if (heading.textContent !== title) heading.textContent = title;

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

    days.replaceChildren(...view.weeks.map((week) => {
      const row = document.createElement("tr");
      for (const day of week) {
        const cell = document.createElement("td");
        if (day !== null) {
          cell.textContent = convertDigits(String(day), numberingSystem);
          if (day === view.todayDay) cell.setAttribute("aria-current", "date");
        }
        row.append(cell);
      }
      return row;
    }));
  };
}
