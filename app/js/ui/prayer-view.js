function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createPrayerView(document, { searchCities, cityLabel, onSelectCity }) {
  const section = document.getElementById("prayer-times");
  const option = document.getElementById("show-prayer-times");
  const controls = document.getElementById("prayer-settings-controls");
  const schedule = document.getElementById("prayer-schedule");
  const statusMessage = document.getElementById("prayer-status");
  const refresh = document.getElementById("prayer-refresh-location");
  const cityNameOutput = document.getElementById("prayer-city-name");
  const citySearch = document.getElementById("prayer-city-search");
  const cityChoices = document.getElementById("prayer-city-choices");
  const cityResults = document.getElementById("prayer-city-results");
  const citySearchStatus = document.getElementById("prayer-city-search-status");
  const labels = [
    [document.getElementById("prayer-settings-heading"), "title"],
    [document.getElementById("prayer-settings-label"), "settingsLabel"],
    [document.getElementById("prayer-heading"), "title"],
    [document.getElementById("prayer-location-note"), "locationNote"],
    [document.getElementById("prayer-city-label"), "cityLabel"],
    [document.getElementById("prayer-city-choices-label"), "chooseCity"],
    [refresh, "refreshLocation"],
  ];
  const entries = Array.from(schedule.querySelectorAll("[data-prayer]"), (entry) => ({
    name: entry.dataset.prayer,
    label: entry.querySelector("dt"),
    value: entry.querySelector("bdi"),
  }));
  let lastMessages;
  let cities = new Map();
  let showIdleChoices = true;

  function synchronizeCities() {
    const query = citySearch.value.trim();
    const matches = query || showIdleChoices ? searchCities(query) : [];
    cities = new Map(matches.map((city) => [city.id, city]));
    cityChoices.hidden = !matches.length;
    updateText(citySearchStatus, query && !matches.length ? lastMessages.noCities : "");

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = lastMessages.chooseCity;
    cityResults.replaceChildren(placeholder, ...matches.map((city) => {
      const choice = document.createElement("option");
      choice.value = city.id;
      choice.textContent = cityLabel(city);
      return choice;
    }));
  }

  citySearch.addEventListener("input", (event) => {
    if (!event.isComposing) synchronizeCities();
  });
  citySearch.addEventListener("focus", () => {
    if (showIdleChoices) return;
    showIdleChoices = true;
    synchronizeCities();
  });
  citySearch.addEventListener("compositionend", synchronizeCities);
  cityResults.addEventListener("change", () => {
    const city = cities.get(cityResults.value);
    if (!city) return;

    citySearch.value = "";
    showIdleChoices = false;
    synchronizeCities();
    onSelectCity(city);
    option.focus({ preventScroll: true });
  });

  // Keep a saved city's schedule visible while a replacement location is being requested.
  return function renderPrayer({ enabled, status, times, messages, cityName = "", timeDirection = "auto" }) {
    if (messages !== lastMessages) {
      for (const [element, key] of labels) updateText(element, messages[key]);
      for (const { name, label } of entries) updateText(label, messages[name]);
      citySearch.placeholder = messages.cityPlaceholder;
      lastMessages = messages;
      synchronizeCities();
    }

    option.checked = enabled;
    controls.hidden = !enabled;
    section.hidden = !enabled;
    cityNameOutput.hidden = !cityName;
    updateText(cityNameOutput, cityName);
    refresh.disabled = status === "locating";
    schedule.hidden = !times;
    const statusText = status === "ready" ? cityName : messages[status] ?? "";
    updateText(statusMessage, enabled ? statusText : "");

    if (!schedule.hidden) {
      for (const { name, value } of entries) {
        if (value.dir !== timeDirection) value.dir = timeDirection;
        updateText(value, times[name] ?? "—");
      }
    }
  };
}
