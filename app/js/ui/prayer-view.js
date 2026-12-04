function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createPrayerView(document) {
  const section = document.getElementById("prayer-times");
  const option = document.getElementById("show-prayer-times");
  const schedule = document.getElementById("prayer-schedule");
  const statusMessage = document.getElementById("prayer-status");
  const refresh = document.getElementById("prayer-refresh-location");
  const labels = [
    [document.getElementById("prayer-settings-label"), "settingsLabel"],
    [document.getElementById("prayer-heading"), "title"],
    [document.getElementById("prayer-location-note"), "locationNote"],
    [refresh, "refreshLocation"],
  ];
  const entries = Array.from(schedule.querySelectorAll("[data-prayer]"), (entry) => ({
    name: entry.dataset.prayer,
    label: entry.querySelector("dt"),
    value: entry.querySelector("bdi"),
  }));
  let lastMessages;

  // ready receives localized display strings keyed by the data-prayer identifiers.
  return function renderPrayer({ enabled, status, times, messages }) {
    if (messages !== lastMessages) {
      for (const [element, key] of labels) updateText(element, messages[key]);
      for (const { name, label } of entries) updateText(label, messages[name]);
      lastMessages = messages;
    }

    option.checked = enabled;
    section.hidden = !enabled;
    refresh.disabled = status === "locating";
    schedule.hidden = status !== "ready" || !times;
    const statusText = enabled && status !== "idle" && status !== "ready" ? messages[status] : "";
    updateText(statusMessage, statusText);

    if (!schedule.hidden) {
      for (const { name, value } of entries) updateText(value, times[name] ?? "—");
    }
  };
}
