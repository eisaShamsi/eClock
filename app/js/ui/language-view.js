import { LOCALES } from "../i18n/locales.js";

export function createLanguageView(document, localeSelect, firstWeekdaySelect) {
  const labels = document.querySelectorAll("[data-label]");
  const accessibleLabels = document.querySelectorAll("[data-aria-label]");

  localeSelect.replaceChildren(...LOCALES.map(({ locale, name, direction }) => {
    const option = document.createElement("option");
    option.value = locale;
    option.textContent = name;
    option.lang = locale;
    option.dir = direction;
    return option;
  }));

  return function applyLanguage({ locale, direction, ui, weekdays }) {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
    localeSelect.value = locale;
    for (const label of labels) label.textContent = ui[label.dataset.label];
    for (const label of accessibleLabels) label.setAttribute("aria-label", ui[label.dataset.ariaLabel]);
    for (const option of firstWeekdaySelect.options) option.textContent = weekdays[Number(option.value)];
  };
}
