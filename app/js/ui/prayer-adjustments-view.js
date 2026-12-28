import { prayerMessagesFor } from "../../locales/prayer.js";
import { prayerSettingsMessagesFor } from "../../locales/prayer-settings.js";
import { ADHAN_PRAYERS } from "../prayer/adhan-timing.js";
import { MAX_PRAYER_ADJUSTMENT, MIN_PRAYER_ADJUSTMENT } from "../prayer/adjustments.js";

const METHOD_REGIONS = {
  uae: "AE", sharjah: "AE", egyptian: "EG", tehran: "IR", qom: "IR", kuwait: "KW", qatar: "QA",
  turkey: "TR", algeria: "DZ", tunisia: "TN", morocco: "MA", jordan: "JO", france: "FR",
  singapore: "SG", malaysia: "MY", indonesia: "ID", palestine: "PS", libya: "LY", bahrain: "BH", oman: "OM",
};

const NAMED_METHODS = {
  mwl: ["رابطة العالم الإسلامي", "Muslim World League"],
  ummAlQura: ["أم القرى", "Umm al-Qura"],
  isna: ["الجمعية الإسلامية لأمريكا الشمالية", "Islamic Society of North America"],
  karachi: ["كراتشي", "Karachi"],
  banuri: ["بنوري تاون", "Binori Town"],
};

export function createPrayerAdjustmentsView(document, { onAdjust, onReset }) {
  const group = document.getElementById("prayer-time-adjustments");
  const grid = document.getElementById("prayer-adjustment-fields");
  const methodName = document.getElementById("prayer-calculation-method");
  const reset = document.getElementById("reset-prayer-adjustments");
  const labels = group.querySelectorAll("[data-prayer-settings-message]");
  let language;
  let copy;
  let regions;
  let shownMethod;

  const controls = ADHAN_PRAYERS.map(name => {
    const row = document.createElement("div");
    row.className = "prayer-adjustment-row";
    const label = document.createElement("label");
    const input = document.createElement("input");
    const earlier = document.createElement("button");
    const later = document.createElement("button");
    input.id = `prayer-adjust-${name}`;
    input.type = "number";
    input.dir = "ltr";
    input.setAttribute("aria-describedby", "prayer-adjustment-note");
    input.min = String(MIN_PRAYER_ADJUSTMENT);
    input.max = String(MAX_PRAYER_ADJUSTMENT);
    input.step = "1";
    input.value = "0";
    label.htmlFor = input.id;
    earlier.type = "button";
    earlier.textContent = "−";
    later.type = "button";
    later.textContent = "+";
    const control = { name, label, input, earlier, later, value: 0 };
    earlier.addEventListener("click", () => onAdjust(name, control.value - 1));
    later.addEventListener("click", () => onAdjust(name, control.value + 1));
    input.addEventListener("change", () => {
      const value = input.valueAsNumber;
      if (input.validity.valid && Number.isInteger(value)) onAdjust(name, value);
      else input.value = String(control.value);
    });
    row.append(label, earlier, input, later);
    grid.append(row);
    return control;
  });

  reset.addEventListener("click", onReset);

  return {
    synchronize(locale, adjustments) {
      if (language !== locale) {
        language = locale;
        copy = prayerSettingsMessagesFor(locale);
        const prayers = prayerMessagesFor(locale);
        regions = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(locale, { type: "region" }) : null;
        for (const label of labels) label.textContent = copy[label.dataset.prayerSettingsMessage];
        for (const { name, label, earlier, later } of controls) {
          label.textContent = prayers[name];
          earlier.setAttribute("aria-label", copy.advance.replace("{prayer}", prayers[name]));
          later.setAttribute("aria-label", copy.delay.replace("{prayer}", prayers[name]));
        }
        shownMethod = undefined;
      }

      for (const control of controls) {
        const { name, input, earlier, later } = control;
        const value = adjustments[name];
        control.value = value;
        if (input.valueAsNumber !== value) input.value = String(value);
        earlier.disabled = value <= MIN_PRAYER_ADJUSTMENT;
        later.disabled = value >= MAX_PRAYER_ADJUSTMENT;
      }
      reset.disabled = controls.every(control => control.value === 0);
    },
    setMethod(method) {
      if (shownMethod === method) return;
      shownMethod = method;
      const named = NAMED_METHODS[method];
      const region = METHOD_REGIONS[method];
      methodName.textContent = named ? named[language === "ar-AE" ? 0 : 1]
        : region ? regions?.of(region) ?? region : copy.methodUnavailable;
      methodName.lang = named && language !== "ar-AE" ? "en" : language;
    },
  };
}
