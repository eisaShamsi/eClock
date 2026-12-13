import { prayerMessagesFor } from "../../locales/prayer.js";
import { convertDigits } from "../i18n/numerals.js";

export function createPrayerCountdownView(document) {
  const row = document.getElementById("prayer-countdown");
  const label = document.getElementById("prayer-countdown-label");
  const value = document.getElementById("prayer-countdown-value");
  const suffix = document.getElementById("prayer-countdown-suffix");
  const spoken = document.getElementById("prayer-countdown-spoken");
  const date = document.getElementById("clock-date");
  const secondaryDate = document.getElementById("clock-secondary-date");
  const astronomy = document.getElementById("astronomy-display");
  const analog = document.getElementById("analog-clock-area");
  let lastContent;
  let spokenFormatters;

  return function renderPrayerCountdown(countdown, { clockStyle, locale, numberingSystem }) {
    if (row.hidden !== !countdown) row.hidden = !countdown;
    if (!countdown) return;

    const dateEnd = secondaryDate.hidden ? date : secondaryDate;
    const anchor = astronomy.hidden ? dateEnd : clockStyle === "analog" ? analog : astronomy;
    if (row.previousElementSibling !== anchor) anchor.after(row);

    const { name, hours, minutes } = countdown;
    const content = `${locale}/${numberingSystem}/${name}/${hours}/${minutes}`;
    if (content === lastContent) return;
    lastContent = content;

    const messages = prayerMessagesFor(locale);
    const pattern = messages.nextPrayerCountdownLabel.replace("{prayer}", () => messages[name]);
    const [before, after] = pattern.split("{duration}");
    label.textContent = before;
    suffix.textContent = after;
    const digits = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    value.textContent = convertDigits(digits, numberingSystem);

    if (spokenFormatters?.locale !== locale || spokenFormatters.numberingSystem !== numberingSystem) {
      const options = { style: "unit", unitDisplay: "long", numberingSystem };
      spokenFormatters = {
        locale, numberingSystem,
        hour: new Intl.NumberFormat(locale, { ...options, unit: "hour" }),
        minute: new Intl.NumberFormat(locale, { ...options, unit: "minute" }),
        list: new Intl.ListFormat(locale, { type: "unit" }),
      };
    }
    const units = [];
    if (hours) units.push(spokenFormatters.hour.format(hours));
    if (minutes) units.push(spokenFormatters.minute.format(minutes));
    const duration = convertDigits(spokenFormatters.list.format(units), numberingSystem);
    spoken.textContent = pattern.replace("{duration}", () => duration);
  };
}
