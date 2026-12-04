import {
  INTERNATIONAL_CALENDARS, isInternationalCalendar, supportsInternationalCalendar,
} from "../calendar/international.js";
import { CALENDAR_MODES } from "../calendar/modes.js";

const fallbackNames = {
  hebrew: "Hebrew", persian: "Persian", chinese: "Chinese", japanese: "Japanese",
  indian: "Indian National", buddhist: "Buddhist", coptic: "Coptic", ethiopic: "Ethiopic",
  dangi: "Dangi (Korean)", roc: "Minguo", "islamic-umalqura": "Umm al-Qura",
};
const arabicNames = {
  hebrew: "التقويم العبري", persian: "التقويم الفارسي", chinese: "التقويم الصيني", japanese: "التقويم الياباني",
  indian: "التقويم الوطني الهندي", buddhist: "التقويم البوذي", coptic: "التقويم القبطي", ethiopic: "التقويم الإثيوبي",
  dangi: "تقويم دانغي الكوري", roc: "تقويم مينغو", "islamic-umalqura": "تقويم أم القرى",
};

function calendarNames(locale) {
  try {
    return new Intl.DisplayNames(locale, { type: "calendar", fallback: "none" });
  } catch (error) {
    if (error instanceof RangeError || error instanceof TypeError) return null;
    throw error;
  }
}

export function createCalendarSettings(primarySelect, secondarySelect, status) {
  const document = secondarySelect.ownerDocument;
  const supported = INTERNATIONAL_CALENDARS.filter(supportsInternationalCalendar);
  let lastPrimary;
  let lastMessages;
  let lastUnavailable;

  function synchronize(mode, messages) {
    const { primary, secondary } = CALENDAR_MODES[mode];
    const unavailable = isInternationalCalendar(secondary) && !supported.includes(secondary)
      ? secondary : null;
    primarySelect.value = primary;
    if (primary !== lastPrimary || messages !== lastMessages || unavailable !== lastUnavailable) {
      const available = ["", primary === "gregory" ? "hijri" : "gregory", ...supported];
      if (unavailable) available.push(unavailable);
      const names = calendarNames(messages.locale);
      const labels = { "": messages.ui.noSecondaryCalendar, gregory: messages.ui.calendarGregorian,
        hijri: messages.ui.calendarHijri };
      secondarySelect.replaceChildren(...available.map((id) => {
        const option = document.createElement("option");
        option.value = id;
        option.disabled = id === unavailable;
        const translated = labels[id] ?? names?.of(id) ?? (messages.locale === "ar-AE" ? arabicNames[id] : undefined);
        option.textContent = translated ?? fallbackNames[id];
        if (!translated) option.lang = "en";
        return option;
      }));
      status.textContent = unavailable ? messages.ui.calendarUnavailable : "";
      lastPrimary = primary;
      lastMessages = messages;
      lastUnavailable = unavailable;
    }
    secondarySelect.value = secondary ?? "";
  }

  function getSelection() {
    const primary = primarySelect.value;
    const secondary = secondarySelect.value;
    return secondary && secondary !== primary ? `${primary}-${secondary}` : primary;
  }

  function displayMode(mode) {
    const { primary, secondary } = CALENDAR_MODES[mode];
    return isInternationalCalendar(secondary) && !supported.includes(secondary) ? primary : mode;
  }

  return { synchronize, getSelection, displayMode };
}
