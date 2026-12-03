function segmentTime(parts) {
  const segments = [];
  for (const { type, value } of parts) {
    if (type === "dayPeriod") {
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
  const date = document.getElementById("clock-date");
  const zone = document.getElementById("clock-zone");
  const zoneStatus = document.getElementById("zone-status");
  let timeNodes = [];

  return function renderClock(snapshot, timeZoneChoice) {
    const segments = segmentTime(snapshot.timeParts);
    if (segments.length !== timeNodes.length
        || segments.some(({ type }, index) => type !== timeNodes[index].type)) {
      timeNodes = segments.map(({ type }) => {
        const element = document.createElement(type === "digits" ? "bdi" : "span");
        if (type === "digits") {
          element.dir = "ltr";
        } else {
          element.className = "clock-day-period";
        }
        return { type, element };
      });
      clockValue.replaceChildren(...timeNodes.map(({ element }) => element));
    }

    segments.forEach(({ value }, index) => updateText(timeNodes[index].element, value));
    time.dateTime = new Date(snapshot.instantMs).toISOString();
    const { year, month, day } = snapshot.gregorianDate;
    date.dateTime = [year, month, day].map((value, index) => (
      String(value).padStart(index === 0 ? 4 : 2, "0")
    )).join("-");

    updateText(date, snapshot.dateText);
    const deviceZone = timeZoneChoice === "device" || snapshot.timeZoneFallback;
    const zoneLabel = deviceZone
      ? messages.deviceZone
      : (messages.zones[timeZoneChoice] ?? snapshot.effectiveTimeZone);
    updateText(zone, zoneLabel);
    updateText(zoneStatus, snapshot.timeZoneFallback ? messages.zoneFallback : "");
  };
}
