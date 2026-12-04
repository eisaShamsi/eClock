function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

export function createPrayerView(document, { searchCities, cityLabel, onSelectCity }) {
  const section = document.getElementById("prayer-times");
  const option = document.getElementById("show-prayer-times");
  const controls = document.getElementById("prayer-settings-controls");
  const schedule = document.getElementById("prayer-schedule");
  const statusMessage = document.getElementById("prayer-status");
  const activeStatus = document.getElementById("prayer-active-status");
  const adhanOption = document.getElementById("play-adhan");
  const adhanControls = document.getElementById("adhan-audio-controls");
  const adhanEnable = document.getElementById("adhan-enable-audio");
  const adhanAudioStatus = document.getElementById("adhan-audio-status");
  const refresh = document.getElementById("prayer-refresh-location");
  const cityNameOutput = document.getElementById("prayer-city-name");
  const citySearch = document.getElementById("prayer-city-search");
  const cityResults = document.getElementById("prayer-city-results");
  const citySearchStatus = document.getElementById("prayer-city-search-status");
  const labels = [
    [document.getElementById("prayer-settings-heading"), "title"],
    [document.getElementById("prayer-settings-label"), "settingsLabel"],
    [document.getElementById("prayer-heading"), "title"],
    [document.getElementById("prayer-location-note"), "locationNote"],
    [document.getElementById("prayer-city-label"), "cityLabel"],
    [refresh, "refreshLocation"],
    [document.getElementById("play-adhan-label"), "adhanSetting"],
    [adhanEnable, "adhanActivate"],
    [document.getElementById("adhan-credits"), "adhanCredits"],
  ];
  const entries = Array.from(schedule.querySelectorAll("[data-prayer]"), (tile) => {
    const name = tile.dataset.prayer;
    const marker = name === "sunrise" ? null : document.createElement("dd");
    if (marker) {
      marker.className = "prayer-active-marker";
      marker.hidden = true;
      tile.append(marker);
    }
    return { name, label: tile.querySelector("dt"), value: tile.querySelector("bdi"), tile, marker };
  });
  let lastMessages;
  let cities = [];
  let activeIndex = -1;
  let editing = false;
  let composing = false;
  let selectedLabel = "";

  adhanEnable.addEventListener("click", (event) => {
    if (adhanEnable.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, { capture: true });

  function updateCities(matches, statusText = "") {
    cities = matches;
    activeIndex = -1;
    citySearch.removeAttribute("aria-activedescendant");
    cityResults.replaceChildren(...cities.map((city) => {
      const choice = document.createElement("li");
      choice.id = `prayer-city-option-${city.id}`;
      choice.dataset.cityId = city.id;
      choice.dir = "auto";
      choice.setAttribute("role", "option");
      choice.setAttribute("aria-selected", "false");
      choice.textContent = cityLabel(city);
      return choice;
    }));
    cityResults.scrollTop = 0;
    cityResults.hidden = !cities.length;
    const expanded = String(Boolean(cities.length));
    if (citySearch.getAttribute("aria-expanded") !== expanded) {
      citySearch.setAttribute("aria-expanded", expanded);
    }
    updateText(citySearchStatus, statusText);
  }

  function synchronizeCities(allowEmpty = false) {
    const query = editing ? citySearch.value.trim() : "";
    const hasQuery = /[\p{L}\p{N}]/u.test(query.replaceAll("\u0640", ""));
    const matches = hasQuery || allowEmpty ? searchCities(hasQuery ? query : "", 20) : [];
    updateCities(matches, hasQuery && !matches.length ? lastMessages.noCities : "");
  }

  function highlightCity(offset) {
    const previous = cityResults.children[activeIndex];
    previous?.setAttribute("aria-selected", "false");
    activeIndex = activeIndex === -1 ? (offset > 0 ? 0 : cities.length - 1)
      : (activeIndex + offset + cities.length) % cities.length;
    const choice = cityResults.children[activeIndex];
    choice.setAttribute("aria-selected", "true");
    citySearch.setAttribute("aria-activedescendant", choice.id);
    choice.scrollIntoView({ block: "nearest" });
  }

  function cancelEdit() {
    editing = false;
    composing = false;
    citySearch.value = selectedLabel;
    updateCities([]);
  }

  function chooseCity(city) {
    editing = false;
    updateCities([]);
    citySearch.focus({ preventScroll: true });
    onSelectCity(city);
  }

  citySearch.addEventListener("input", (event) => {
    editing = true;
    if (!composing && !event.isComposing) synchronizeCities();
  });
  citySearch.addEventListener("compositionstart", () => {
    editing = true;
    composing = true;
    updateCities([]);
  });
  citySearch.addEventListener("compositionend", () => {
    composing = false;
    if (document.activeElement === citySearch) synchronizeCities();
  });
  citySearch.addEventListener("blur", cancelEdit);
  citySearch.addEventListener("keydown", (event) => {
    // Some WebKit versions flag the IME's committing Enter with keyCode 229 only.
    if (composing || event.isComposing || event.keyCode === 229) return;

    if (event.key === "Escape" && (editing || !cityResults.hidden)) {
      event.preventDefault();
      cancelEdit();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (cityResults.hidden) synchronizeCities(true);
      if (cities.length) {
        event.preventDefault();
        highlightCity(event.key === "ArrowDown" ? 1 : -1);
      }
    }
    if (event.key === "Enter" && !cityResults.hidden) {
      event.preventDefault();
      const index = activeIndex === -1 && cities.length === 1 ? 0 : activeIndex;
      if (index !== -1) chooseCity(cities[index]);
    }
  });
  cityResults.addEventListener("mousedown", (event) => {
    if (event.button === 0 && event.target.closest("[role='option']")) event.preventDefault();
  });
  cityResults.addEventListener("click", (event) => {
    const choice = event.target.closest("[role='option']");
    if (!choice) return;

    const city = cities.find(({ id }) => id === choice.dataset.cityId);
    if (city) chooseCity(city);
  });

  // Keep a saved city's schedule visible while a replacement location is being requested.
  return function renderPrayer({
    enabled, status, times, messages, selectedCity, cityName = "", timeDirection = "auto",
    playAdhan = false, adhanStatus = null, activePrayer = null,
  }) {
    selectedLabel = selectedCity ? cityName : "";
    if (!editing && citySearch.value !== selectedLabel) citySearch.value = selectedLabel;
    if (!enabled && (editing || !cityResults.hidden)) cancelEdit();

    if (messages !== lastMessages) {
      for (const [element, key] of labels) updateText(element, messages[key]);
      for (const { name, label } of entries) updateText(label, messages[name]);
      citySearch.placeholder = messages.cityPlaceholder;
      cityResults.setAttribute("aria-label", messages.chooseCity);
      lastMessages = messages;
      if (!composing && (editing || !cityResults.hidden)) {
        synchronizeCities(!cityResults.hidden);
      }
    }

    option.checked = enabled;
    controls.hidden = !enabled;
    adhanOption.checked = playAdhan;
    const adhanEnabled = enabled && playAdhan;
    adhanControls.hidden = !adhanEnabled;
    if (adhanEnabled && adhanStatus === "adhanReady" && document.activeElement === adhanEnable) {
      adhanOption.focus({ preventScroll: true });
    }
    adhanEnable.hidden = !adhanEnabled || adhanStatus === "adhanReady";
    adhanEnable.setAttribute("aria-disabled", String(adhanStatus === "adhanActivating"));
    updateText(adhanAudioStatus, adhanEnabled ? messages[adhanStatus] ?? "" : "");
    section.hidden = !enabled;
    cityNameOutput.hidden = !cityName;
    updateText(cityNameOutput, cityName);
    refresh.disabled = status === "locating";
    schedule.hidden = !times;
    const statusText = status === "ready" ? cityName : messages[status] ?? "";
    updateText(statusMessage, enabled ? statusText : "");

    let activeName;
    for (const { name, value, tile, marker } of entries) {
      if (!schedule.hidden) {
        if (value.dir !== timeDirection) value.dir = timeDirection;
        updateText(value, times[name] ?? "—");
      }
      if (!marker) continue;

      const isActive = enabled && !schedule.hidden && name === activePrayer;
      if (marker.hidden !== !isActive) marker.hidden = !isActive;
      if (isActive) {
        activeName = name;
        if (tile.getAttribute("aria-current") !== "true") tile.setAttribute("aria-current", "true");
        updateText(marker, messages.prayerDue);
      } else {
        tile.removeAttribute("aria-current");
      }
    }
    updateText(activeStatus, activeName ? messages.prayerNow.replace("{prayer}", () => messages[activeName]) : "");
  };
}
