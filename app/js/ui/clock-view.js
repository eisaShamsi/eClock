function segmentTime(parts, compact) {
  const segments = [];
  for (const { type, value } of parts) {
    if (type === "dayPeriod" || (compact && type === "second")) {
      segments.push({ type, value });
    } else {
      const previous = segments.at(-1);
      if (previous?.type === "digits") {
        previous.value += value;
      } else {
        segments.push({ type: "digits", value });
      }
    }
  }
  return segments.filter(({ value }) => value.trim());
}

function updateText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

export function createClockView(document, messages) {
  const time = document.getElementById("clock-time");
  const clockValue = document.getElementById("clock-value");
  const spokenTime = document.getElementById("clock-spoken");
  const weekday = document.getElementById("clock-weekday");
  const date = document.getElementById("clock-date");
  const secondaryDate = document.getElementById("clock-secondary-date");
  const zone = document.getElementById("clock-zone");
  const zoneStatus = document.getElementById("zone-status");
  const unitList = new Intl.ListFormat(messages.locale, { type: "unit" });
  let timeNodes = [];

  return function renderClock(snapshot, timeZoneChoice, hourCycle) {
    const compact = hourCycle === "h23";
    const timeDirection = compact ? "ltr" : messages.direction;
    if (clockValue.dir !== timeDirection) clockValue.dir = timeDirection;
    if (time.dataset.hourCycle !== hourCycle) {
      time.dataset.hourCycle = hourCycle;
      spokenTime.hidden = !compact;
      if (compact) clockValue.setAttribute("aria-hidden", "true");
      else clockValue.removeAttribute("aria-hidden");
    }
    const segments = segmentTime(snapshot.timeParts, compact);
    if (segments.length !== timeNodes.length
        || segments.some(({ type }, index) => type !== timeNodes[index].type)) {
      timeNodes = segments.map(({ type }) => {
        const element = document.createElement(type === "dayPeriod" ? "span" : "bdi");
        if (type === "dayPeriod") {
          element.className = "clock-day-period";
        } else {
          element.dir = "ltr";
          if (type === "second") element.className = "clock-seconds";
        }
        return { type, element };
      });
      clockValue.replaceChildren(...timeNodes.map(({ element }) => element));
    }

    segments.forEach(({ value }, index) => updateText(timeNodes[index].element, value));
    if (compact) {
      const units = snapshot.timeParts.filter(({ type }) => type !== "literal")
        .map(({ type, value }) => {
          const unit = messages.timeUnits[type];
          return unit.includes("{value}") ? unit.replace("{value}", value) : `${unit} ${value}`;
        });
      updateText(spokenTime, unitList.format(units));
    }
    time.dateTime = new Date(snapshot.instantMs).toISOString();
    const { year, month, day } = snapshot.displayDate ?? snapshot.gregorianDate;
    const civilDate = [year, month, day].map((value, index) => (
      String(value).padStart(index === 0 ? 4 : 2, "0")
    )).join("-");

    weekday.hidden = !snapshot.weekdayText;
    updateText(weekday, snapshot.weekdayText ?? "");
    date.dateTime = civilDate;
    date.hidden = !snapshot.dateText;
    updateText(date, snapshot.dateText ?? "");
    secondaryDate.dateTime = civilDate;
    secondaryDate.hidden = !snapshot.secondaryDateText;
    updateText(secondaryDate, snapshot.secondaryDateText ?? "");
    const deviceZone = timeZoneChoice === "device" || snapshot.timeZoneFallback;
    const zoneLabel = deviceZone ? messages.deviceZone : messages.zones[timeZoneChoice];
    if (zoneLabel) {
      updateText(zone, zoneLabel);
    } else if (zone.firstElementChild?.textContent !== timeZoneChoice) {
      const identifier = document.createElement("bdi");
      identifier.dir = "ltr";
      identifier.lang = "en";
      identifier.textContent = timeZoneChoice;
      zone.replaceChildren(identifier);
    }
    updateText(zoneStatus, snapshot.timeZoneFallback ? messages.zoneFallback : "");
  };
}
